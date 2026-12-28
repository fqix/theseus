package service

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"net"
	"net/http"
	"net/http/httptest"
	"path"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	appsv1 "k8s.io/api/apps/v1"
	corev1 "k8s.io/api/core/v1"
	metav1 "k8s.io/apimachinery/pkg/apis/meta/v1"
	"k8s.io/client-go/kubernetes/fake"

	"github.com/fqix/theseus/internal/model"
	"github.com/fqix/theseus/internal/store"
)

func freePort(t *testing.T) int {
	t.Helper()
	ln, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	defer ln.Close()
	return ln.Addr().(*net.TCPAddr).Port
}

// newForwardTest serves a Service "web" in namespace "d" with one running pod.
func newForwardTest(t *testing.T) (*BrowseService, *store.Store) {
	t.Helper()
	pod := corev1.Pod{TypeMeta: metav1.TypeMeta{Kind: "Pod", APIVersion: "v1"}, ObjectMeta: metav1.ObjectMeta{Name: "web-1", Namespace: "d", Labels: map[string]string{"app": "web"}},
		Status: corev1.PodStatus{Phase: corev1.PodRunning}}
	return newForwardTestOn(t, func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		switch r.URL.Path {
		case "/api/v1/namespaces/d/services/web":
			_ = json.NewEncoder(w).Encode(corev1.Service{TypeMeta: metav1.TypeMeta{Kind: "Service", APIVersion: "v1"}, ObjectMeta: metav1.ObjectMeta{Name: "web", Namespace: "d"},
				Spec: corev1.ServiceSpec{Selector: map[string]string{"app": "web"}, Ports: []corev1.ServicePort{{Port: 80}}}})
		case "/api/v1/namespaces/d/pods":
			_ = json.NewEncoder(w).Encode(corev1.PodList{TypeMeta: metav1.TypeMeta{Kind: "PodList", APIVersion: "v1"}, Items: []corev1.Pod{pod}})
		default:
			writeNotFound(w)
		}
	})
}

func writeNotFound(w http.ResponseWriter) {
	w.WriteHeader(http.StatusNotFound)
	_, _ = w.Write([]byte(`{"kind":"Status","apiVersion":"v1","status":"Failure","reason":"NotFound","code":404}`))
}

// newForwardTestOn has a connection "c1", and "c2" for production, to a cluster that api serves.
func newForwardTestOn(t *testing.T, api http.HandlerFunc) (*BrowseService, *store.Store) {
	t.Helper()
	srv := httptest.NewServer(api)
	t.Cleanup(srv.Close)
	core, st := newCore(t, func(o *Options) { o.Emit = func(string, any) {} })
	ref := store.NewSecretRef()
	if err := st.PutSecret(ref, []byte("t")); err != nil {
		t.Fatal(err)
	}
	if err := core.update(func(cfg *store.Config) error {
		access := &model.ClusterAccess{Server: srv.URL, Auth: model.AuthConfig{Type: model.AuthToken, TokenRef: ref}}
		cfg.Connections = append(cfg.Connections,
			model.Connection{ID: "c1", Name: "dev", Mode: model.ModeDirect, Cluster: access},
			model.Connection{ID: "c2", Name: "prod", Mode: model.ModeDirect, Production: true, Cluster: access})
		return nil
	}); err != nil {
		t.Fatal(err)
	}
	b := NewBrowseService(core)
	t.Cleanup(func() { _ = b.ServiceShutdown() })
	return b, st
}

func TestSavedForwards(t *testing.T) {
	ctx := context.Background()
	b, st := newForwardTest(t)
	port := freePort(t)
	f, err := b.SaveForward(ctx, SavedForward{ConnID: "c1", Namespace: "d", Kind: "Service", Name: "web", Port: 80, LocalPort: port, AutoStart: true}, "")
	if err != nil || f.ID == "" {
		t.Fatalf("save: %+v %v", f, err)
	}
	// another forward may not take its local port; changing the saved one may
	if _, err := b.SaveForward(ctx, SavedForward{ConnID: "c1", Namespace: "d", Kind: "Service", Name: "api", Port: 80, LocalPort: port}, ""); err == nil || !strings.Contains(err.Error(), "already used") {
		t.Errorf("same local port: %v", err)
	}
	f.AutoStart = false
	if _, err := b.SaveForward(ctx, f, ""); err != nil {
		t.Fatal(err)
	}
	f.AutoStart = true
	if _, err := b.SaveForward(ctx, f, ""); err != nil {
		t.Fatal(err)
	}
	for want, bad := range map[string]SavedForward{
		"production":        {ConnID: "c2", Namespace: "d", Kind: "Service", Name: "web", Port: 80, LocalPort: 1},
		"not Ingress":       {ConnID: "c1", Namespace: "d", Kind: "Ingress", Name: "web", Port: 80, LocalPort: 1},
		"local port fixed":  {ConnID: "c1", Namespace: "d", Kind: "Service", Name: "web", Port: 80},
		"name are required": {ConnID: "c1", Kind: "Service", Port: 80, LocalPort: 1},
	} {
		if _, err := b.SaveForward(ctx, bad, ""); err == nil || !strings.Contains(err.Error(), want) {
			t.Errorf("want %q, got %v", want, err)
		}
	}
	list, _ := b.SavedForwards()
	if len(list) != 1 || !list[0].AutoStart {
		t.Fatalf("saved: %+v", list)
	}

	// auto-start starts it once; starting it again returns the running one
	if err := b.AutoStartForwards(ctx, "c1"); err != nil {
		t.Fatal(err)
	}
	running := b.PortForwards()
	if len(running) != 1 || running[0].Saved != f.ID || running[0].LocalPort != port {
		t.Fatalf("running: %+v", running)
	}
	if v, err := b.StartSavedForward(ctx, f.ID); err != nil || v.ID != running[0].ID {
		t.Errorf("start again: %+v %v", v, err)
	}
	if err := b.AutoStartForwards(ctx, "c1"); err != nil || len(b.PortForwards()) != 1 {
		t.Errorf("auto-start again: %v, %d running", err, len(b.PortForwards()))
	}
	// starting it from two places at once starts it once
	b.StopPortForward(running[0].ID)
	errs := make(chan error, 2)
	for range 2 {
		go func() { errs <- b.AutoStartForwards(ctx, "c1") }()
	}
	if e1, e2 := <-errs, <-errs; e1 != nil || e2 != nil || len(b.PortForwards()) != 1 {
		t.Errorf("concurrent starts: %v, %v, %d running", e1, e2, len(b.PortForwards()))
	}
	running = b.PortForwards()
	// a saved forward that cannot start says which one
	if _, err := b.SaveForward(ctx, SavedForward{ConnID: "c1", Namespace: "d", Kind: "Service", Name: "gone", Port: 80, LocalPort: freePort(t), AutoStart: true}, ""); err != nil {
		t.Fatal(err)
	}
	if err := b.AutoStartForwards(ctx, "c1"); err == nil || !strings.Contains(err.Error(), "Service gone port 80") {
		t.Errorf("failed auto-start: %v", err)
	}

	// saving a running forward links it, so starting the saved one does not start another
	b.StopPortForward(running[0].ID)
	v, err := b.StartPortForward(ctx, PortForwardRequest{ConnID: "c1", Namespace: "d", Kind: "Service", Name: "web", Port: 80, LocalPort: port})
	if err != nil {
		t.Fatal(err)
	}
	if err := b.DeleteSavedForward(f.ID); err != nil {
		t.Fatal(err)
	}
	if f, err = b.SaveForward(ctx, SavedForward{ConnID: "c1", Namespace: "d", Kind: "Service", Name: "web", Port: 80, LocalPort: v.LocalPort}, v.ID); err != nil {
		t.Fatal(err)
	}
	if again, err := b.StartSavedForward(ctx, f.ID); err != nil || again.ID != v.ID {
		t.Errorf("linked: %+v %v", again, err)
	}
	if err := b.DeleteSavedForward(f.ID); err != nil {
		t.Fatal(err)
	}
	if l := b.PortForwards(); len(l) != 1 || l[0].Saved != "" {
		t.Errorf("still linked after the delete: %+v", l)
	}

	// deleting the connection forgets its saved forwards
	if err := NewConnectionService(b.core).Delete("c1"); err != nil {
		t.Fatal(err)
	}
	if cfg, _ := st.LoadConfig(); len(cfg.PortForwards) != 0 {
		t.Errorf("left %+v", cfg.PortForwards)
	}
}

// A pod's port forward that is saved while it runs follows the pod's workload
// from then on, as the saved one does.
func TestSaveRunningPodForward(t *testing.T) {
	ctx := context.Background()
	var gone atomic.Bool            // the pod web-abc-1
	dialed := make(chan string, 10) // pods that were asked for a port forward
	b, _ := newForwardTestOn(t, func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		d := &appsv1.Deployment{TypeMeta: metav1.TypeMeta{Kind: "Deployment", APIVersion: "apps/v1"}, ObjectMeta: metav1.ObjectMeta{Name: "web", Namespace: "d", UID: "d"},
			Spec: appsv1.DeploymentSpec{Selector: &metav1.LabelSelector{MatchLabels: map[string]string{"app": "web"}}}}
		rs := &appsv1.ReplicaSet{TypeMeta: metav1.TypeMeta{Kind: "ReplicaSet", APIVersion: "apps/v1"}, ObjectMeta: metav1.ObjectMeta{Name: "web-abc", Namespace: "d", UID: "rs",
			OwnerReferences: []metav1.OwnerReference{*metav1.NewControllerRef(d, appsv1.SchemeGroupVersion.WithKind("Deployment"))}}}
		pod := func(name string) corev1.Pod {
			return corev1.Pod{TypeMeta: metav1.TypeMeta{Kind: "Pod", APIVersion: "v1"}, ObjectMeta: metav1.ObjectMeta{Name: name, Namespace: "d", Labels: map[string]string{"app": "web"},
				OwnerReferences: []metav1.OwnerReference{*metav1.NewControllerRef(rs, appsv1.SchemeGroupVersion.WithKind("ReplicaSet"))}}, Status: corev1.PodStatus{Phase: corev1.PodRunning}}
		}
		pods := []corev1.Pod{pod("web-abc-0")}
		if !gone.Load() {
			pods = append(pods, pod("web-abc-1"))
		}
		switch r.URL.Path {
		case "/api/v1/namespaces/d/pods/web-abc-1":
			_ = json.NewEncoder(w).Encode(pod("web-abc-1"))
		case "/api/v1/namespaces/d/pods":
			_ = json.NewEncoder(w).Encode(corev1.PodList{TypeMeta: metav1.TypeMeta{Kind: "PodList", APIVersion: "v1"}, Items: pods})
		case "/apis/apps/v1/namespaces/d/replicasets/web-abc":
			_ = json.NewEncoder(w).Encode(rs)
		case "/apis/apps/v1/namespaces/d/deployments/web":
			_ = json.NewEncoder(w).Encode(d)
		default:
			if p, ok := strings.CutSuffix(r.URL.Path, "/portforward"); ok {
				select {
				case dialed <- path.Base(p):
				default:
				}
			}
			writeNotFound(w)
		}
	})
	v, err := b.StartPortForward(ctx, PortForwardRequest{ConnID: "c1", Namespace: "d", Kind: "Pod", Name: "web-abc-1", Port: 80})
	if err != nil {
		t.Fatal(err)
	}
	if _, err := b.SaveForward(ctx, SavedForward{ConnID: "c1", Namespace: "d", Kind: v.Kind, Name: v.Name, Port: v.Port, LocalPort: v.LocalPort}, v.ID); err != nil {
		t.Fatal(err)
	}
	if l := b.PortForwards(); len(l) != 1 || l[0].Kind != "Deployment" || l[0].Name != "web" {
		t.Errorf("running: %+v", l)
	}
	for _, want := range []string{"web-abc-1", "web-abc-0"} {
		c, err := net.Dial("tcp", v.Address)
		if err != nil {
			t.Fatal(err)
		}
		_, _ = c.Read(make([]byte, 1)) // until it is closed, as the port forward fails here
		c.Close()
		select {
		case p := <-dialed:
			if p != want {
				t.Errorf("forwarded to %s, want %s", p, want)
			}
		case <-time.After(10 * time.Second):
			t.Fatalf("not forwarded: %+v", b.PortForwards())
		}
		for len(dialed) > 0 { // tried again with SPDY
			<-dialed
		}
		gone.Store(true)
	}
}

// A saved port forward can be changed while its pod is gone.
func TestChangeSavedPodForward(t *testing.T) {
	b, _ := newForwardTest(t)
	f := SavedForward{ID: "f1", ConnID: "c1", Namespace: "d", Kind: "Pod", Name: "db-1", Port: 80, LocalPort: freePort(t)}
	if err := b.core.update(func(cfg *store.Config) error {
		cfg.PortForwards = []SavedForward{f}
		return nil
	}); err != nil {
		t.Fatal(err)
	}
	f.AutoStart = true
	if got, err := b.SaveForward(context.Background(), f, ""); err != nil || got != f {
		t.Errorf("%+v %v", got, err)
	}
}

// The error of a port forward goes away once a connection finds its pod again,
// though that connection is still open.
func TestForwardErrorGoes(t *testing.T) {
	var phase atomic.Value
	phase.Store(corev1.PodRunning)
	reached, end := make(chan struct{}, 10), make(chan struct{})
	b, _ := newForwardTestOn(t, func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		switch r.URL.Path {
		case "/api/v1/namespaces/d/pods/db-1":
			_ = json.NewEncoder(w).Encode(corev1.Pod{TypeMeta: metav1.TypeMeta{Kind: "Pod", APIVersion: "v1"}, ObjectMeta: metav1.ObjectMeta{Name: "db-1", Namespace: "d"},
				Status: corev1.PodStatus{Phase: phase.Load().(corev1.PodPhase)}})
		case "/api/v1/namespaces/d/pods/db-1/portforward":
			reached <- struct{}{}
			<-end
			writeNotFound(w)
		default:
			writeNotFound(w)
		}
	})
	defer close(end)
	v, err := b.StartPortForward(context.Background(), PortForwardRequest{ConnID: "c1", Namespace: "d", Kind: "Pod", Name: "db-1", Port: 80})
	if err != nil {
		t.Fatal(err)
	}
	dial := func() net.Conn {
		t.Helper()
		c, err := net.Dial("tcp", v.Address)
		if err != nil {
			t.Fatal(err)
		}
		t.Cleanup(func() { c.Close() })
		return c
	}
	phase.Store(corev1.PodPending) // recreated
	_, _ = dial().Read(make([]byte, 1))
	if e := b.PortForwards()[0].LastError; !strings.Contains(e, "Pending") {
		t.Fatalf("while the pod is pending: %q", e)
	}
	phase.Store(corev1.PodRunning)
	dial()
	select {
	case <-reached:
	case <-time.After(10 * time.Second):
		t.Fatal("not forwarded")
	}
	if e := b.PortForwards()[0].LastError; e != "" {
		t.Errorf("once the pod runs again: %q", e)
	}
}

// A running port forward refuses new connections once its connection is read-only.
func TestForwardOnProduction(t *testing.T) {
	b, _ := newForwardTest(t)
	conns := NewConnectionService(b.core)
	if err := conns.SaveEnvironment("", Environment{Name: "live"}); err != nil {
		t.Fatal(err)
	}
	if err := conns.MoveConnection("c1", "live"); err != nil {
		t.Fatal(err)
	}
	v, err := b.StartPortForward(context.Background(), PortForwardRequest{ConnID: "c1", Namespace: "d", Kind: "Service", Name: "web", Port: 80})
	if err != nil {
		t.Fatal(err)
	}
	// connect returns the forward's error after a new connection, which the test's API server always fails
	connect := func() string {
		t.Helper()
		c, err := net.Dial("tcp", v.Address)
		if err != nil {
			t.Fatal(err)
		}
		defer c.Close()
		_ = c.SetReadDeadline(time.Now().Add(10 * time.Second))
		if _, err := c.Read(make([]byte, 1)); !errors.Is(err, io.EOF) {
			t.Fatalf("the connection should be closed: %v", err)
		}
		return b.PortForwards()[0].LastError
	}
	if e := connect(); e == "" || strings.Contains(e, "read-only") {
		t.Fatalf("while writable: %q", e)
	}
	for _, production := range []bool{true, false} {
		if err := conns.SaveEnvironment("live", Environment{Name: "live", EnvironmentSettings: model.EnvironmentSettings{Production: production}}); err != nil {
			t.Fatal(err)
		}
		if e := connect(); strings.Contains(e, "read-only") != production {
			t.Errorf("production %v: %q", production, e)
		}
	}
}

func TestPodWorkload(t *testing.T) {
	ctx := context.Background()
	d := &appsv1.Deployment{ObjectMeta: metav1.ObjectMeta{Name: "web", Namespace: "d", UID: "d"},
		Spec: appsv1.DeploymentSpec{Selector: &metav1.LabelSelector{MatchLabels: map[string]string{"app": "web"}}}}
	rs := &appsv1.ReplicaSet{ObjectMeta: metav1.ObjectMeta{Name: "web-abc", Namespace: "d", UID: "rs",
		OwnerReferences: []metav1.OwnerReference{*metav1.NewControllerRef(d, appsv1.SchemeGroupVersion.WithKind("Deployment"))}}}
	pod := func(name string, phase corev1.PodPhase, owner *metav1.OwnerReference) *corev1.Pod {
		app, _, _ := strings.Cut(name, "-")
		p := &corev1.Pod{ObjectMeta: metav1.ObjectMeta{Name: name, Namespace: "d", Labels: map[string]string{"app": app}}, Status: corev1.PodStatus{Phase: phase}}
		if owner != nil {
			p.OwnerReferences = []metav1.OwnerReference{*owner}
		}
		return p
	}
	kc := fake.NewClientset(d, rs,
		pod("web-abc-1", corev1.PodPending, metav1.NewControllerRef(rs, appsv1.SchemeGroupVersion.WithKind("ReplicaSet"))),
		pod("web-abc-2", corev1.PodRunning, metav1.NewControllerRef(rs, appsv1.SchemeGroupVersion.WithKind("ReplicaSet"))),
		pod("db-0", corev1.PodRunning, &metav1.OwnerReference{APIVersion: "apps/v1", Kind: "StatefulSet", Name: "db", UID: "s", Controller: new(true)}),
		pod("alone", corev1.PodRunning, nil))
	for pod, want := range map[string]string{"web-abc-1": "Deployment/web", "db-0": "Pod/db-0", "alone": "Pod/alone"} {
		kind, name, err := podWorkload(ctx, kc, "d", pod)
		if err != nil || kind+"/"+name != want {
			t.Errorf("%s: %s/%s %v", pod, kind, name, err)
		}
	}
	if p, err := workloadPod(ctx, kc, "d", "Deployment", "web", ""); err != nil || p.Name != "web-abc-2" {
		t.Errorf("running pod: %s %v", p, err)
	}
	_ = kc.CoreV1().Pods("d").Delete(ctx, "web-abc-2", metav1.DeleteOptions{})
	_ = kc.CoreV1().Pods("d").Delete(ctx, "db-0", metav1.DeleteOptions{})
	_ = kc.CoreV1().Pods("d").Delete(ctx, "alone", metav1.DeleteOptions{})
	if _, err := workloadPod(ctx, kc, "d", "Deployment", "web", ""); err == nil || !strings.Contains(err.Error(), "no running pods") {
		t.Errorf("none running: %v", err)
	}
}
