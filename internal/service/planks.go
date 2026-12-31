package service

import (
	"cmp"
	"context"
	"errors"
	"fmt"
	"slices"
	"strconv"
	"sync"
	"time"

	appsv1 "k8s.io/api/apps/v1"
	corev1 "k8s.io/api/core/v1"
	metav1 "k8s.io/apimachinery/pkg/apis/meta/v1"
	"k8s.io/apimachinery/pkg/types"
	"k8s.io/client-go/kubernetes"
)

// Planks are the pods behind each Deployment, StatefulSet and DaemonSet: which
// run the version that is being rolled out, which an older one, and which do not work.
type Planks struct {
	Workloads []WorkloadPlanks `json:"workloads"`           // null when truncated: pods that were not read would look missing
	Truncated bool             `json:"truncated,omitempty"` // some list hit maxOverviewItems
}

// WorkloadPlanks are the pods of one workload.
type WorkloadPlanks struct {
	Kind      string       `json:"kind"`
	Resource  string       `json:"resource"`
	Namespace string       `json:"namespace"`
	Name      string       `json:"name"`
	Desired   int          `json:"desired"`
	Ready     int          `json:"ready"`
	Stuck     string       `json:"stuck,omitempty"` // why the rollout of a Deployment cannot go on
	Groups    []PlankGroup `json:"groups"`
}

// PlankGroup counts the pods of a workload that are alike.
type PlankGroup struct {
	Old    bool     `json:"old"`   // of an earlier version of the pod template
	State  string   `json:"state"` // one of the plank states
	Reason string   `json:"reason,omitempty"`
	Count  int      `json:"count"`
	Pods   []string `json:"pods"` // the names of the first maxPlankNames
	IDs    []string `json:"ids"`  // the starts of their UIDs: a new pod may have the name of the one it replaces
}

// The states of a pod, by how much attention it needs.
const (
	plankFailed   = "failed"
	plankWaiting  = "waiting" // for a node
	plankStarting = "starting"
	plankReady    = "ready"
)

var plankOrder = []string{plankReady, plankStarting, plankWaiting, plankFailed}

const maxPlankNames = 40

// plankKinds are the kinds the planks of all workloads are made of.
var plankKinds = map[string]bool{"Pod": true, "Deployment": true, "StatefulSet": true, "DaemonSet": true, "ReplicaSet": true}

// plankSources are the lists that the planks of all kinds are made of.
type plankSources struct {
	deployments  []appsv1.Deployment
	statefulSets []appsv1.StatefulSet
	daemonSets   []appsv1.DaemonSet
	replicaSets  []appsv1.ReplicaSet
	pods         []corev1.Pod
}

// Planks groups the pods of the workloads of a kind (Deployment, StatefulSet or
// DaemonSet; empty: all of them), in all namespaces or in one. It only lists
// what the kind needs.
func (s *BrowseService) Planks(ctx context.Context, connID, namespace, kind string) (Planks, error) {
	cl, err := s.clients(ctx, connID)
	if err != nil {
		return Planks{}, err
	}
	return planks(ctx, cl.Kube, namespace, kind, time.Now())
}

func planks(ctx context.Context, kc kubernetes.Interface, ns, kind string, now time.Time) (Planks, error) {
	resources := []string{"pods"}
	switch kind {
	case "":
		resources = append(resources, "deployments.v1.apps", "replicasets.v1.apps", "statefulsets.v1.apps", "daemonsets.v1.apps")
	case "Deployment":
		resources = append(resources, "deployments.v1.apps", "replicasets.v1.apps")
	case "StatefulSet":
		resources = append(resources, "statefulsets.v1.apps")
	case "DaemonSet":
		resources = append(resources, "daemonsets.v1.apps")
	default:
		return Planks{}, fmt.Errorf("the pods of a %s are not grouped", kind)
	}
	var src plankSources
	more, errs := make([]bool, len(resources)), make([]error, len(resources))
	var wg sync.WaitGroup
	for i, r := range resources {
		k := workloadKinds[slices.IndexFunc(workloadKinds, func(k workloadKind) bool { return k.resource == r })]
		wg.Go(func() {
			_, more[i], errs[i] = k.count(ctx, kc, ns, &src)
		})
	}
	wg.Wait()
	if err := errors.Join(errs...); err != nil {
		return Planks{}, fmt.Errorf("list the pods of workloads: %w", err)
	}
	if slices.Contains(more, true) {
		return Planks{Truncated: true}, nil
	}
	return Planks{Workloads: src.group(now)}, nil
}

// group finds the pods of each workload.
func (src *plankSources) group(now time.Time) []WorkloadPlanks {
	type workload struct {
		planks *WorkloadPlanks
		old    func(corev1.Pod) bool // nil: decided by the ReplicaSet
	}
	byUID := map[types.UID]workload{}
	list := make([]*WorkloadPlanks, 0, len(src.deployments)+len(src.statefulSets)+len(src.daemonSets))
	add := func(o metav1.ObjectMeta, kind, resource string, desired int, old func(corev1.Pod) bool) *WorkloadPlanks {
		w := &WorkloadPlanks{Kind: kind, Resource: resource, Namespace: o.Namespace, Name: o.Name, Desired: desired, Groups: []PlankGroup{}}
		list = append(list, w)
		byUID[o.UID] = workload{w, old}
		return w
	}
	revision := map[types.UID]string{} // the one a Deployment rolls out
	for _, d := range src.deployments {
		add(d.ObjectMeta, "Deployment", "deployments.v1.apps", replicas(d.Spec.Replicas), nil).Stuck = stuckRollout(d)
		revision[d.UID] = d.Annotations["deployment.kubernetes.io/revision"]
	}
	for _, s := range src.statefulSets {
		update := s.Status.UpdateRevision
		add(s.ObjectMeta, "StatefulSet", "statefulsets.v1.apps", replicas(s.Spec.Replicas), func(p corev1.Pod) bool {
			return update != "" && p.Labels[appsv1.ControllerRevisionHashLabelKey] != update
		})
	}
	// a rollback raises the generation of a DaemonSet but takes up the revision
	// it had, and the pods that still run that one are not replaced
	generations, current := map[types.UID]string{}, map[types.UID]map[string]bool{}
	for _, d := range src.daemonSets {
		generations[d.UID], current[d.UID] = d.Annotations[appsv1.DeprecatedTemplateGeneration], map[string]bool{}
	}
	for _, p := range src.pods {
		if o := metav1.GetControllerOf(&p); o != nil && current[o.UID] != nil && p.Labels["pod-template-generation"] == generations[o.UID] {
			current[o.UID][p.Labels[appsv1.ControllerRevisionHashLabelKey]] = true
		}
	}
	for _, d := range src.daemonSets {
		generation, hashes := generations[d.UID], current[d.UID]
		// with OnDelete there may be no pod of the current generation to tell the revision by
		if d.Status.ObservedGeneration >= d.Generation && d.Status.UpdatedNumberScheduled > 0 && d.Status.UpdatedNumberScheduled >= d.Status.DesiredNumberScheduled {
			generation = ""
		}
		add(d.ObjectMeta, "DaemonSet", "daemonsets.v1.apps", int(d.Status.DesiredNumberScheduled), func(p corev1.Pod) bool {
			return generation != "" && p.Labels["pod-template-generation"] != generation && !hashes[p.Labels[appsv1.ControllerRevisionHashLabelKey]]
		})
	}
	type replicaSet struct {
		owner types.UID
		old   bool
	}
	sets := map[types.UID]replicaSet{}
	for _, r := range src.replicaSets {
		if o := metav1.GetControllerOf(&r); o != nil {
			sets[r.UID] = replicaSet{o.UID, r.Annotations["deployment.kubernetes.io/revision"] != revision[o.UID]}
		}
	}

	for _, p := range src.pods {
		o := metav1.GetControllerOf(&p)
		// finished pods (evicted, say) have been replaced, and those being deleted no longer count
		if o == nil || p.DeletionTimestamp != nil || p.Status.Phase == corev1.PodSucceeded || p.Status.Phase == corev1.PodFailed {
			continue
		}
		uid, old := o.UID, false
		if rs, ok := sets[uid]; ok {
			uid, old = rs.owner, rs.old
		}
		w, ok := byUID[uid]
		if !ok {
			continue
		}
		if w.old != nil {
			old = w.old(p)
		}
		state, reason := plankState(p, now)
		if podReady(p) { // as the cluster counts it, also between two crashes
			w.planks.Ready++
		}
		w.planks.add(old, state, reason, p)
	}
	res := make([]WorkloadPlanks, 0, len(list))
	for _, w := range list {
		slices.SortStableFunc(w.Groups, func(a, b PlankGroup) int {
			if a.Old != b.Old {
				return cmp.Compare(strconv.FormatBool(a.Old), strconv.FormatBool(b.Old)) // the new version first
			}
			return cmp.Compare(slices.Index(plankOrder, a.State), slices.Index(plankOrder, b.State))
		})
		res = append(res, *w)
	}
	return res
}

func (w *WorkloadPlanks) add(old bool, state, reason string, pod corev1.Pod) {
	i := slices.IndexFunc(w.Groups, func(g PlankGroup) bool { return g.Old == old && g.State == state && g.Reason == reason })
	if i < 0 {
		i = len(w.Groups)
		w.Groups = append(w.Groups, PlankGroup{Old: old, State: state, Reason: reason})
	}
	g := &w.Groups[i]
	g.Count++
	if len(g.Pods) < maxPlankNames {
		g.Pods = append(g.Pods, pod.Name)
		g.IDs = append(g.IDs, fmt.Sprintf("%.8s", pod.UID))
	}
}

// crashReset is how long a container has to run for the kubelet to forget its
// crashes and restart it without delay again.
const crashReset = 10 * time.Minute

// notReadyAfter is how long a started container may take to be ready before it
// counts as failed, as in the health check.
const notReadyAfter = time.Minute

// plankState tells whether a pod works, and why not in the words of kubectl.
// A container that keeps crashing counts as failed also while it runs between
// two crashes; see crashing.
func plankState(p corev1.Pod, now time.Time) (state, reason string) {
	containers := slices.Concat(p.Status.InitContainerStatuses, p.Status.ContainerStatuses)
	for _, c := range containers {
		if w := c.State.Waiting; w != nil && w.Reason != "" && w.Reason != "ContainerCreating" && w.Reason != "PodInitializing" {
			return plankFailed, w.Reason
		}
		if t := c.State.Terminated; t != nil && t.ExitCode != 0 {
			return plankFailed, t.Reason
		}
	}
	for _, c := range containers {
		if crashing(c, now) {
			return plankFailed, "Restarting"
		}
	}
	if podReady(p) {
		return plankReady, ""
	}
	for _, c := range p.Status.ContainerStatuses {
		// it has started (its startup probe, if any, is through) and still does not answer
		if c.State.Running != nil && !c.Ready && c.Started != nil && *c.Started && now.Sub(c.State.Running.StartedAt.Time) >= notReadyAfter {
			return plankFailed, "NotReady"
		}
	}
	for _, c := range p.Status.Conditions {
		// the node was lost: its pods are marked as not ready, without the reason that
		// the kubelet gives, and nobody reports on their containers
		if c.Type == corev1.PodReady && c.Status == corev1.ConditionFalse && c.Reason == "" && allReady(p.Status.ContainerStatuses) {
			return plankFailed, "NotReady"
		}
		if c.Type == corev1.PodScheduled && c.Status == corev1.ConditionFalse {
			return plankWaiting, c.Reason
		}
	}
	return plankStarting, ""
}

func allReady(containers []corev1.ContainerStatus) bool {
	return len(containers) > 0 && !slices.ContainsFunc(containers, func(c corev1.ContainerStatus) bool { return !c.Ready })
}

func podReady(p corev1.Pod) bool {
	return slices.ContainsFunc(p.Status.Conditions, func(c corev1.PodCondition) bool {
		return c.Type == corev1.PodReady && c.Status == corev1.ConditionTrue
	})
}

// crashing reports whether a running container is between two crashes: its last
// run failed before crashReset was over, and this one has not lasted that long
// yet. A run that ended without an error only counts from the third restart, as
// a server that keeps ending does not work either.
func crashing(c corev1.ContainerStatus, now time.Time) bool {
	last := c.LastTerminationState.Terminated
	if c.State.Running == nil || last == nil || c.RestartCount == 0 {
		return false
	}
	// containerd says so of a container that was gone when containerd started:
	// the node was restarted, the container did not fail
	if last.Reason == "Unknown" && last.ExitCode == 255 {
		return false
	}
	if last.ExitCode == 0 && c.RestartCount < 3 {
		return false
	}
	return last.FinishedAt.Sub(last.StartedAt.Time) < crashReset && now.Sub(c.State.Running.StartedAt.Time) < crashReset
}

// stuckRollout is why the pods of a Deployment cannot be created or did not
// become available in time; empty while it goes on.
func stuckRollout(d appsv1.Deployment) string {
	for _, c := range d.Status.Conditions {
		if (c.Type == appsv1.DeploymentReplicaFailure && c.Status == corev1.ConditionTrue) ||
			(c.Type == appsv1.DeploymentProgressing && c.Status == corev1.ConditionFalse) {
			return c.Reason
		}
	}
	return ""
}

func replicas(n *int32) int {
	if n == nil {
		return 1
	}
	return int(*n)
}
