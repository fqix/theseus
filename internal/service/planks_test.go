package service

import (
	"context"
	"reflect"
	"testing"
	"time"

	appsv1 "k8s.io/api/apps/v1"
	corev1 "k8s.io/api/core/v1"
	metav1 "k8s.io/apimachinery/pkg/apis/meta/v1"
	"k8s.io/apimachinery/pkg/types"
	"k8s.io/client-go/kubernetes/fake"
)

func TestPlanks(t *testing.T) {
	yes, four := true, int32(4)
	ownedBy := func(kind, uid string) []metav1.OwnerReference {
		return []metav1.OwnerReference{{Kind: kind, UID: types.UID(uid), Controller: &yes}}
	}
	revision := func(r string) map[string]string {
		return map[string]string{"deployment.kubernetes.io/revision": r}
	}
	pod := func(name, set string, st corev1.PodStatus) *corev1.Pod {
		return &corev1.Pod{ObjectMeta: metav1.ObjectMeta{Name: name, Namespace: "shop", UID: types.UID(name + "-0123456789"), OwnerReferences: ownedBy("ReplicaSet", set)}, Status: st}
	}
	condition := func(c corev1.PodConditionType, s corev1.ConditionStatus, reason string) corev1.PodStatus {
		return corev1.PodStatus{Phase: corev1.PodRunning, Conditions: []corev1.PodCondition{{Type: c, Status: s, Reason: reason}}}
	}
	ready := condition(corev1.PodReady, corev1.ConditionTrue, "")
	crash := corev1.PodStatus{Phase: corev1.PodRunning, ContainerStatuses: []corev1.ContainerStatus{{
		State: corev1.ContainerState{Waiting: &corev1.ContainerStateWaiting{Reason: "CrashLoopBackOff"}},
	}}}
	creating := corev1.PodStatus{Phase: corev1.PodPending, ContainerStatuses: []corev1.ContainerStatus{{
		State: corev1.ContainerState{Waiting: &corev1.ContainerStateWaiting{Reason: "ContainerCreating"}},
	}}}
	kc := fake.NewClientset(
		&appsv1.Deployment{ObjectMeta: metav1.ObjectMeta{Name: "web", Namespace: "shop", UID: "d", Annotations: revision("2")}, Spec: appsv1.DeploymentSpec{Replicas: &four}},
		&appsv1.ReplicaSet{ObjectMeta: metav1.ObjectMeta{Name: "web-1", Namespace: "shop", UID: "rs1", Annotations: revision("1"), OwnerReferences: ownedBy("Deployment", "d")}},
		&appsv1.ReplicaSet{ObjectMeta: metav1.ObjectMeta{Name: "web-2", Namespace: "shop", UID: "rs2", Annotations: revision("2"), OwnerReferences: ownedBy("Deployment", "d")}},
		pod("a", "rs1", ready),
		pod("b", "rs1", ready),
		pod("c", "rs2", crash),
		pod("d", "rs2", creating),
		pod("e", "rs2", ready),
		pod("f", "rs2", condition(corev1.PodScheduled, corev1.ConditionFalse, "Unschedulable")),
		pod("evicted", "rs1", corev1.PodStatus{Phase: corev1.PodFailed}),
		pod("stranger", "other", ready),
	)
	got, err := planks(context.Background(), kc, "", "Deployment", time.Now())
	if err != nil {
		t.Fatal(err)
	}
	want := []WorkloadPlanks{{
		Kind: "Deployment", Resource: "deployments.v1.apps", Namespace: "shop", Name: "web", Desired: 4, Ready: 3,
		Groups: []PlankGroup{
			{State: plankReady, Count: 1, Pods: []string{"e"}, IDs: []string{"e-012345"}},
			{State: plankStarting, Count: 1, Pods: []string{"d"}, IDs: []string{"d-012345"}},
			{State: plankWaiting, Reason: "Unschedulable", Count: 1, Pods: []string{"f"}, IDs: []string{"f-012345"}},
			{State: plankFailed, Reason: "CrashLoopBackOff", Count: 1, Pods: []string{"c"}, IDs: []string{"c-012345"}},
			{Old: true, State: plankReady, Count: 2, Pods: []string{"a", "b"}, IDs: []string{"a-012345", "b-012345"}},
		},
	}}
	if !reflect.DeepEqual(got.Workloads, want) {
		t.Errorf("planks:\n got %+v\nwant %+v", got.Workloads, want)
	}
}

func TestPlankStateBetweenCrashes(t *testing.T) {
	now := time.Date(2026, 12, 30, 12, 0, 0, 0, time.UTC)
	ago := func(d time.Duration) metav1.Time { return metav1.NewTime(now.Add(-d)) }
	running := func(d time.Duration) corev1.ContainerState {
		return corev1.ContainerState{Running: &corev1.ContainerStateRunning{StartedAt: ago(d)}}
	}
	// a run of the given length that ended the given time ago
	ended := func(code int32, reason string, length, since time.Duration) corev1.ContainerState {
		return corev1.ContainerState{Terminated: &corev1.ContainerStateTerminated{ExitCode: code, Reason: reason, StartedAt: ago(since + length), FinishedAt: ago(since)}}
	}
	waiting := func(reason string) corev1.ContainerState {
		return corev1.ContainerState{Waiting: &corev1.ContainerStateWaiting{Reason: reason}}
	}
	crash := ended(1, "Error", 4*time.Second, 40*time.Second)
	tests := []struct {
		name   string
		status corev1.ContainerStatus
		init   []corev1.ContainerStatus
		ready  bool
		want   string
		reason string
	}{
		{name: "never restarted", status: corev1.ContainerStatus{State: running(time.Hour)}, ready: true, want: plankReady},
		// one crash cycle: every step of it is a failure
		{name: "crashed", status: corev1.ContainerStatus{RestartCount: 3, State: crash}, want: plankFailed, reason: "Error"},
		{name: "backing off", status: corev1.ContainerStatus{RestartCount: 3, State: waiting("CrashLoopBackOff"), LastTerminationState: crash}, want: plankFailed, reason: "CrashLoopBackOff"},
		{name: "running between crashes", status: corev1.ContainerStatus{RestartCount: 4, State: running(2 * time.Second), LastTerminationState: crash}, ready: true, want: plankFailed, reason: "Restarting"},
		{name: "running between crashes, not ready", status: corev1.ContainerStatus{RestartCount: 4, State: running(2 * time.Second), LastTerminationState: crash}, want: plankFailed, reason: "Restarting"},
		{name: "after the first crash", status: corev1.ContainerStatus{RestartCount: 1, State: running(2 * time.Second), LastTerminationState: crash}, ready: true, want: plankFailed, reason: "Restarting"},
		{name: "killed for its memory", status: corev1.ContainerStatus{RestartCount: 2, State: running(time.Minute), LastTerminationState: ended(137, "OOMKilled", 5*time.Minute, time.Minute)}, ready: true, want: plankFailed, reason: "Restarting"},
		// works again
		{name: "stable for ten minutes", status: corev1.ContainerStatus{RestartCount: 9, State: running(10 * time.Minute), LastTerminationState: ended(1, "Error", 4*time.Second, 11*time.Minute)}, ready: true, want: plankReady},
		{name: "restarted long ago", status: corev1.ContainerStatus{RestartCount: 30, State: running(72 * time.Hour), LastTerminationState: ended(1, "Error", 4*time.Second, 72*time.Hour)}, ready: true, want: plankReady},
		{name: "one crash after a long run", status: corev1.ContainerStatus{RestartCount: 1, State: running(time.Minute), LastTerminationState: ended(1, "Error", 48*time.Hour, time.Minute)}, ready: true, want: plankReady},
		{name: "node restarted", status: corev1.ContainerStatus{RestartCount: 5, State: running(time.Minute), LastTerminationState: ended(255, "Unknown", time.Minute, time.Minute)}, ready: true, want: plankReady},
		// ended without an error
		{name: "ended once", status: corev1.ContainerStatus{RestartCount: 1, State: running(time.Second), LastTerminationState: ended(0, "Completed", time.Second, time.Second)}, ready: true, want: plankReady},
		{name: "keeps ending", status: corev1.ContainerStatus{RestartCount: 3, State: running(time.Second), LastTerminationState: ended(0, "Completed", time.Second, time.Second)}, ready: true, want: plankFailed, reason: "Restarting"},
		// does not answer
		{name: "just started", status: corev1.ContainerStatus{Started: new(true), State: running(30 * time.Second)}, want: plankStarting},
		{name: "never gets ready", status: corev1.ContainerStatus{Started: new(true), State: running(5 * time.Minute)}, want: plankFailed, reason: "NotReady"},
		{name: "startup probe still running", status: corev1.ContainerStatus{Started: new(false), State: running(20 * time.Minute)}, want: plankStarting},
		{name: "init container done after a retry", status: corev1.ContainerStatus{State: running(time.Minute)}, ready: true, want: plankReady,
			init: []corev1.ContainerStatus{{RestartCount: 2, State: ended(0, "Completed", time.Second, time.Minute), LastTerminationState: ended(1, "Error", time.Second, 2*time.Minute)}}},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			p := corev1.Pod{Status: corev1.PodStatus{Phase: corev1.PodRunning, InitContainerStatuses: tt.init, ContainerStatuses: []corev1.ContainerStatus{tt.status}}}
			if tt.ready {
				p.Status.Conditions = []corev1.PodCondition{{Type: corev1.PodReady, Status: corev1.ConditionTrue}}
			}
			if state, reason := plankState(p, now); state != tt.want || reason != tt.reason {
				t.Errorf("got %s %q, want %s %q", state, reason, tt.want, tt.reason)
			}
		})
	}
}

// After a rollback the pods that were not replaced run the current revision,
// though their generation is an old one.
func TestPlanksDaemonSetRollback(t *testing.T) {
	yes := true
	pod := func(name, generation, hash string) corev1.Pod {
		return corev1.Pod{ObjectMeta: metav1.ObjectMeta{
			Name: name, UID: types.UID(name), Labels: map[string]string{"pod-template-generation": generation, appsv1.ControllerRevisionHashLabelKey: hash},
			OwnerReferences: []metav1.OwnerReference{{Kind: "DaemonSet", UID: "ds", Controller: &yes}},
		}, Status: corev1.PodStatus{Conditions: []corev1.PodCondition{{Type: corev1.PodReady, Status: corev1.ConditionTrue}}}}
	}
	src := plankSources{
		daemonSets: []appsv1.DaemonSet{{
			ObjectMeta: metav1.ObjectMeta{Name: "agent", UID: "ds", Annotations: map[string]string{appsv1.DeprecatedTemplateGeneration: "3"}},
			Status:     appsv1.DaemonSetStatus{DesiredNumberScheduled: 3},
		}},
		pods: []corev1.Pod{pod("kept", "1", "good"), pod("back", "3", "good"), pod("left", "2", "bad")},
	}
	got := src.group(time.Now())[0].Groups
	want := []PlankGroup{{State: plankReady, Count: 2, Pods: []string{"kept", "back"}, IDs: []string{"kept", "back"}}, {Old: true, State: plankReady, Count: 1, Pods: []string{"left"}, IDs: []string{"left"}}}
	if !reflect.DeepEqual(got, want) {
		t.Errorf("got %+v, want %+v", got, want)
	}
}

// With OnDelete, a rollback before any pod is deleted leaves no pod of the
// current generation; the status still says that all of them are up to date.
func TestPlanksDaemonSetRollbackOnDelete(t *testing.T) {
	yes := true
	for updated, old := range map[int32]bool{1: false, 0: true} {
		src := plankSources{
			daemonSets: []appsv1.DaemonSet{{
				ObjectMeta: metav1.ObjectMeta{Name: "agent", UID: "ds", Annotations: map[string]string{appsv1.DeprecatedTemplateGeneration: "3"}},
				Status:     appsv1.DaemonSetStatus{DesiredNumberScheduled: 1, UpdatedNumberScheduled: updated},
			}},
			pods: []corev1.Pod{{ObjectMeta: metav1.ObjectMeta{
				Name: "a", Labels: map[string]string{"pod-template-generation": "1", appsv1.ControllerRevisionHashLabelKey: "good"},
				OwnerReferences: []metav1.OwnerReference{{Kind: "DaemonSet", UID: "ds", Controller: &yes}},
			}}},
		}
		if got := src.group(time.Now())[0].Groups; len(got) != 1 || got[0].Old != old {
			t.Errorf("%d updated: got %+v, want old %v", updated, got, old)
		}
	}
}

// When a node is lost, only the Ready condition of its pods changes: nobody is
// there to report on the containers.
func TestPlankStateLostNode(t *testing.T) {
	yes := true
	pod := func(reason string) corev1.Pod {
		return corev1.Pod{Status: corev1.PodStatus{
			Phase:             corev1.PodRunning,
			Conditions:        []corev1.PodCondition{{Type: corev1.PodReady, Status: corev1.ConditionFalse, Reason: reason}},
			ContainerStatuses: []corev1.ContainerStatus{{Ready: true, Started: &yes, State: corev1.ContainerState{Running: &corev1.ContainerStateRunning{}}}},
		}}
	}
	for reason, want := range map[string]string{"": plankFailed, "ReadinessGatesNotReady": plankStarting, "ContainersNotReady": plankStarting} {
		if got, _ := plankState(pod(reason), time.Now()); got != want {
			t.Errorf("Ready is false for %q: got %s, want %s", reason, got, want)
		}
	}
}

// A rollout that cannot go on is not under way, though its old pods all work.
func TestPlanksStuckRollout(t *testing.T) {
	src := plankSources{deployments: []appsv1.Deployment{
		{ObjectMeta: metav1.ObjectMeta{Name: "quota", UID: "1"}, Status: appsv1.DeploymentStatus{Conditions: []appsv1.DeploymentCondition{
			{Type: appsv1.DeploymentProgressing, Status: corev1.ConditionTrue, Reason: "ReplicaSetUpdated"},
			{Type: appsv1.DeploymentReplicaFailure, Status: corev1.ConditionTrue, Reason: "FailedCreate"},
		}}},
		{ObjectMeta: metav1.ObjectMeta{Name: "slow", UID: "2"}, Status: appsv1.DeploymentStatus{Conditions: []appsv1.DeploymentCondition{
			{Type: appsv1.DeploymentProgressing, Status: corev1.ConditionFalse, Reason: "ProgressDeadlineExceeded"},
		}}},
		{ObjectMeta: metav1.ObjectMeta{Name: "fine", UID: "3"}, Status: appsv1.DeploymentStatus{Conditions: []appsv1.DeploymentCondition{
			{Type: appsv1.DeploymentProgressing, Status: corev1.ConditionTrue, Reason: "NewReplicaSetAvailable"},
		}}},
	}}
	for i, want := range []string{"FailedCreate", "ProgressDeadlineExceeded", ""} {
		if got := src.group(time.Now())[i].Stuck; got != want {
			t.Errorf("%s: got %q, want %q", src.deployments[i].Name, got, want)
		}
	}
}
