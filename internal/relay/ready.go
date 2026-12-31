package relay

import (
	"context"
	"errors"
	"net"
	"net/http"
	"strconv"
	"time"
)

const (
	// AwaitLimit is how long a relay waits for the pods to answer. There may
	// be none that is ready, which must not keep others from using the relay.
	AwaitLimit = 5 * time.Second
	// askEvery and askWait are how often the pods are asked, and how long each
	// time may take.
	askEvery = 200 * time.Millisecond
	askWait  = time.Second
	// readyHold is how long the kubelet's question is kept waiting for the
	// answer, as it asks only once a second. It gives up after one.
	readyHold = 800 * time.Millisecond
)

// AwaitPods waits until origin, the Service that leads to the pods, works
// from here. The nodes learn of a new Service up to a second or more later;
// until then the requests for the pods would fail. It reports whether the pods
// have answered on one of the ports, which is enough: a node learns of all
// ports at once. UDP cannot be asked without sending the pods something.
func AwaitPods(ctx context.Context, origin string, ports []Port, limit time.Duration) bool {
	var addrs []string
	for _, p := range ports {
		if !p.UDP {
			addrs = append(addrs, net.JoinHostPort(origin, strconv.Itoa(p.Number)))
		}
	}
	if len(addrs) == 0 {
		return true
	}
	ctx, cancel := context.WithTimeout(ctx, limit)
	defer cancel()
	answered := make(chan struct{}, 1)
	again := time.NewTicker(askEvery)
	defer again.Stop()
	for {
		for _, a := range addrs {
			go func() {
				if answers(ctx, a) {
					select {
					case answered <- struct{}{}:
					default:
					}
				}
			}()
		}
		select {
		case <-answered:
			return true
		case <-ctx.Done():
			return false
		case <-again.C:
		}
	}
}

// answers reports whether there is a server at addr. That the connection is
// accepted does not tell: some networks do that for any address. So it ends
// its side without sending anything, which servers answer by closing theirs,
// if they have not spoken first.
func answers(ctx context.Context, addr string) bool {
	d := net.Dialer{Timeout: askWait}
	c, err := d.DialContext(ctx, "tcp", addr)
	if err != nil {
		return false
	}
	defer c.Close()
	_ = c.SetDeadline(time.Now().Add(askWait))
	if err := c.(*net.TCPConn).CloseWrite(); err != nil {
		return false
	}
	_, err = c.Read(make([]byte, 1))
	t, ok := errors.AsType[net.Error](err)
	return !ok || !t.Timeout()
}

// ReadyHandler answers the kubelet, which sends a relay no requests before ready is closed.
func ReadyHandler(ready <-chan struct{}) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, req *http.Request) {
		select {
		case <-ready:
		case <-req.Context().Done():
		case <-time.After(readyHold):
			http.Error(w, "the service's pods do not answer yet", http.StatusServiceUnavailable)
		}
	})
}
