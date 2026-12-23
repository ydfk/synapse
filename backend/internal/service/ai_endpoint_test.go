package service

import (
	"net/http"
	"net/netip"
	"testing"
)

func TestProviderEndpoint(t *testing.T) {
	base := "https://api.example.org/v1"
	if s, e := allowedBase(base+"/", []string{base}); s != base || e != nil {
		t.Fatal(e)
	}
	if _, e := allowedBase(base+"test", []string{base}); e == nil {
		t.Fatal("前缀")
	}
	for _, s := range []string{"http://example.org", "https://a@example.org", "https://localhost", "https://127.0.0.1", "https://[::1]", base + "?q=x", base + "#x"} {
		if _, e := allowedBase(s, []string{s}); e == nil {
			t.Fatal(s)
		}
	}
	for _, ip := range []string{"10.0.0.1", "169.254.169.254", "::ffff:127.0.0.1", "fc00::1", "100.64.0.1"} {
		if publicIP(netip.MustParseAddr(ip)) {
			t.Fatal("私有地址")
		}
	}
	if !publicIP(netip.MustParseAddr("1.1.1.1")) || providerClient(nil).CheckRedirect(nil, nil) != http.ErrUseLastResponse {
		t.Fatal("拨号策略")
	}
}
