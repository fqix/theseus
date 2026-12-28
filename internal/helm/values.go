package helm

import (
	"encoding/json"
	"fmt"
	"reflect"
	"strings"

	"sigs.k8s.io/yaml"
)

// Overrides returns the values that differ from a chart's defaults they were
// edited from. A release should keep only these: given all values, it would
// keep this version's defaults, such as the image's tag, when it is upgraded.
// Values that are missing are left out, as the chart's defaults apply to them
// anyway. Without defaults, it returns the values as they are.
func Overrides(values, defaults string) (string, error) {
	if strings.TrimSpace(defaults) == "" {
		return values, nil
	}
	v, err := readValues(values)
	if err != nil {
		return "", fmt.Errorf("read the values: %w", err)
	}
	d, err := readValues(defaults)
	if err != nil {
		return "", fmt.Errorf("read the chart's default values: %w", err)
	}
	return yamlOf(overrides(v, d)), nil
}

// readValues merges the documents of a values file, as helm does, and keeps
// numbers as they are written.
func readValues(text string) (map[string]any, error) {
	out := map[string]any{}
	for _, doc := range docSeparator.Split(text, -1) {
		var v map[string]any
		if err := yaml.Unmarshal([]byte(doc), &v, func(d *json.Decoder) *json.Decoder {
			d.UseNumber()
			return d
		}); err != nil {
			return nil, err
		}
		merge(out, v)
	}
	return out, nil
}

func merge(into, from map[string]any) {
	for k, v := range from {
		vm, vIsMap := v.(map[string]any)
		im, iIsMap := into[k].(map[string]any)
		if vIsMap && iIsMap {
			merge(im, vm)
		} else {
			into[k] = v
		}
	}
}

// overrides goes into maps, which helm merges; it replaces everything else as a whole.
func overrides(values, defaults map[string]any) map[string]any {
	out := map[string]any{}
	for k, v := range values {
		d, ok := defaults[k]
		vm, vIsMap := v.(map[string]any)
		dm, dIsMap := d.(map[string]any)
		if vIsMap && dIsMap {
			if m := overrides(vm, dm); len(m) > 0 {
				out[k] = m
			}
		} else if !ok || !reflect.DeepEqual(v, d) {
			out[k] = v
		}
	}
	return out
}
