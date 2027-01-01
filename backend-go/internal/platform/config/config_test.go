package config

import "testing"

func TestParseEnvLineQuirks(t *testing.T) {
	cases := []struct {
		line string
		key  string
		val  string
		ok   bool
	}{
		{`# comment`, "", "", false},
		{`JWT_SECRET = "fake-secret" # inline note`, "JWT_SECRET", "fake-secret", true},
		{"NEXT_PUBLIC_FIREBASE_PROJECT_ID\t = \"demo-proj\"", "NEXT_PUBLIC_FIREBASE_PROJECT_ID", "demo-proj", true},
		{`CASHFREE_APP_ID = ""fake-app-id""`, "CASHFREE_APP_ID", "fake-app-id", true},
		{`PLAIN_KEY=plain_val`, "PLAIN_KEY", "plain_val", true},
	}
	for _, tc := range cases {
		k, v, ok := parseEnvLine(tc.line)
		if ok != tc.ok || k != tc.key || v != tc.val {
			t.Fatalf("parseEnvLine(%q) = (%q, %q, %v), want (%q, %q, %v)", tc.line, k, v, ok, tc.key, tc.val, tc.ok)
		}
	}
}
