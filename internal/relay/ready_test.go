package relay

import (
	"context"
	"io"
	"net"
	"net/http"
	"net/http/httptest"
	"strconv"
	"testing"
	"time"
)

// listen serves each connection to a port of 127.0.0.1 with f.
func listen(t *testing.T, addr string, f func(net.Conn)) Port {
	t.Helper()
	l, err := net.Listen("tcp", addr)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { l.Close() })
	go func() {
		for {
			c, err := l.Accept()
			if err != nil {
				return
			}
			go f(c)
		}
	}()
	return Port{Number: l.Addr().(*net.TCPAddr).Port}
}

func TestAwaitPods(t *testing.T) {
	const limit = 1500 * time.Millisecond
	web := httptest.NewServer(http.NotFoundHandler())
	t.Cleanup(web.Close)
	_, p, _ := net.SplitHostPort(web.Listener.Addr().String())
	n, _ := strconv.Atoi(p)
	speaks := listen(t, "127.0.0.1:0", func(c net.Conn) { _, _ = io.WriteString(c, "hello"); time.Sleep(limit); c.Close() })
	// what stands in for a Service that no node knows yet: some networks accept
	// the connection, and end it later
	nobody := listen(t, "127.0.0.1:0", func(c net.Conn) { time.Sleep(2 * askWait); c.Close() })
	free := func() Port {
		l, err := net.Listen("tcp", "127.0.0.1:0")
		if err != nil {
			t.Fatal(err)
		}
		defer l.Close()
		return Port{Number: l.Addr().(*net.TCPAddr).Port}
	}
	later := free()

	for name, c := range map[string]struct {
		ports []Port
		ok    bool
		most  time.Duration
	}{
		"HTTP":                       {[]Port{{Number: n}}, true, limit / 2},
		"the server speaks first":    {[]Port{speaks}, true, limit / 2},
		"accepted, but by nobody":    {[]Port{nobody}, false, limit + time.Second},
		"refused, no pod is ready":   {[]Port{free()}, false, limit + time.Second},
		"one of two ports":           {[]Port{nobody, {Number: n}}, true, limit / 2},
		"UDP, which cannot be asked": {[]Port{{Number: n, UDP: true}}, true, limit / 2},
	} {
		t.Run(name, func(t *testing.T) {
			t.Parallel()
			begin := time.Now()
			if ok := AwaitPods(t.Context(), "127.0.0.1", c.ports, limit); ok != c.ok {
				t.Errorf("got %v", ok)
			}
			if d := time.Since(begin); d > c.most || !c.ok && d < limit {
				t.Errorf("took %s", d)
			}
		})
	}
	t.Run("they answer later", func(t *testing.T) {
		t.Parallel()
		done := make(chan bool, 1)
		go func() { done <- AwaitPods(t.Context(), "127.0.0.1", []Port{later}, 2*limit) }()
		select {
		case ok := <-done:
			t.Fatalf("got %v before anybody listens", ok)
		case <-time.After(limit / 3):
		}
		listen(t, net.JoinHostPort("127.0.0.1", strconv.Itoa(later.Number)), func(c net.Conn) { c.Close() })
		if !<-done {
			t.Error("not noticed")
		}
	})
	t.Run("the relay is stopped", func(t *testing.T) {
		t.Parallel()
		ctx, cancel := context.WithTimeout(t.Context(), limit/5)
		defer cancel()
		begin := time.Now()
		if AwaitPods(ctx, "127.0.0.1", []Port{nobody}, limit) || time.Since(begin) > limit/2 {
			t.Errorf("after %s", time.Since(begin))
		}
	})
}

func TestReadyHandler(t *testing.T) {
	ready := make(chan struct{})
	h := ReadyHandler(ready)
	ask := func() (int, time.Duration) {
		begin, w := time.Now(), httptest.NewRecorder()
		h.ServeHTTP(w, httptest.NewRequest(http.MethodGet, "/", nil))
		return w.Code, time.Since(begin)
	}
	// less than the second after which the kubelet gives up
	if code, d := ask(); code != http.StatusServiceUnavailable || d < readyHold || d > time.Second {
		t.Errorf("not ready: %d after %s", code, d)
	}
	time.AfterFunc(readyHold/4, func() { close(ready) })
	if code, d := ask(); code != http.StatusOK || d > readyHold {
		t.Errorf("ready while asked: %d after %s", code, d)
	}
	if code, d := ask(); code != http.StatusOK || d > readyHold/4 {
		t.Errorf("ready: %d after %s", code, d)
	}
}
