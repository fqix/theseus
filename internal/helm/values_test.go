package helm

import "testing"

func TestOverrides(t *testing.T) {
	defaults := `# the chart's comment
replicaCount: 1
image:
  repository: ghcr.io/x/web
  tag: 6.7.1
resources: {}
limit: 9007199254740993
args: [a, b]
probe:
  path: /
host:
`
	for name, c := range map[string]struct{ values, defaults, want string }{
		"unchanged":            {defaults, defaults, ""},
		"no defaults":          {"# mine\na: 1\n", "", "# mine\na: 1\n"},
		"all removed":          {"", defaults, ""},
		"some removed":         {"replicaCount: 1\n", defaults, ""},
		"nested":               {"replicaCount: 2\nimage:\n  repository: ghcr.io/x/web\n  tag: 6.7.1\n  pullPolicy: Always\n", defaults, "image:\n  pullPolicy: Always\nreplicaCount: 2\n"},
		"list":                 {"args: [a, c]\n", defaults, "args:\n- a\n- c\n"},
		"into an empty map":    {"resources:\n  cpu: 1\n", defaults, "resources:\n  cpu: 1\n"},
		"null drops a default": {"probe:\nhost:\n", defaults, "probe: null\n"},
		"map for a null":       {"host: {}\n", defaults, "host: {}\n"},
		"large numbers":        {"limit: 9007199254740992\n", defaults, "limit: 9007199254740992\n"},
		"documents":            {defaults + "---\nimage:\n  tag: 7.0.0\n", "---\n" + defaults, "image:\n  tag: 7.0.0\n"},
		"subchart":             {"redis:\n  enabled: false\n", defaults, "redis:\n  enabled: false\n"},
	} {
		if got, err := Overrides(c.values, c.defaults); err != nil || got != c.want {
			t.Errorf("%s: %q %v, want %q", name, got, err, c.want)
		}
	}
	if _, err := Overrides("a: [", defaults); err == nil {
		t.Error("broken YAML was accepted")
	}
}
