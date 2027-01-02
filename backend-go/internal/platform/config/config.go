package config

import (
	"bufio"
	"os"
	"strings"
)

// Config holds validated runtime configuration loaded from environment variables.
type Config struct {
	Port               string
	Env                string
	FirebaseProjectID  string
	FirebaseBucket     string
	CredentialsFile    string
	JWTSecret          string
	GmailUser          string
	GmailAppPassword   string
	GeminiAPIKey       string
	CashfreeAppID      string
	CashfreeSecretKey  string
	CashfreeEnv        string
	CronSecret         string
	AllowedCORSOrigins []string
}

// Load reads environment variables (auto-loading .env / ../.env / .env.local if present
// without overriding variables already set in the process environment).
func Load() Config {
	loadDotEnv(".env", "../.env", ".env.local", "../.env.local")

	port := getEnv("PORT", "8080")
	env := getEnv("APP_ENV", "development")
	projectID := getEnv("FIREBASE_PROJECT_ID", getEnv("NEXT_PUBLIC_FIREBASE_PROJECT_ID", "mlsc-30"))
	bucket := getEnv("FIREBASE_STORAGE_BUCKET", getEnv("NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET", "mlsc-30.firebasestorage.app"))
	credsFile := cleanValue(os.Getenv("GOOGLE_APPLICATION_CREDENTIALS"))
	jwtSecret := cleanValue(os.Getenv("JWT_SECRET"))
	gmailUser := cleanValue(os.Getenv("GMAIL_USER"))
	gmailPass := cleanValue(os.Getenv("GMAIL_APP_PASSWORD"))
	geminiKey := getEnv("GEMINI_API_KEY", os.Getenv("GOOGLE_API_KEY"))
	cfAppID := cleanValue(os.Getenv("CASHFREE_APP_ID"))
	cfSecret := cleanValue(os.Getenv("CASHFREE_SECRET_KEY"))
	cronSecret := cleanValue(os.Getenv("CRON_SECRET"))

	cfDefault := "sandbox"
	if strings.HasPrefix(cfSecret, "cfsk_ma_prod_") {
		cfDefault = "production"
	}
	cfEnv := strings.ToLower(getEnv("CASHFREE_MODE", getEnv("NEXT_PUBLIC_CASHFREE_MODE", getEnv("next_PUBLIC_CASHFREE_MODE", cfDefault))))

	rawOrigins := getEnv(
		"CORS_ALLOWED_ORIGINS",
		"https://mlscsvec.com,https://www.mlscsvec.com,http://localhost:3000,http://127.0.0.1:3000,http://localhost:9002",
	)
	var origins []string
	for _, o := range strings.Split(rawOrigins, ",") {
		if trimmed := strings.TrimSpace(o); trimmed != "" {
			origins = append(origins, trimmed)
		}
	}

	return Config{
		Port:               port,
		Env:                env,
		FirebaseProjectID:  projectID,
		FirebaseBucket:     bucket,
		CredentialsFile:    credsFile,
		JWTSecret:          jwtSecret,
		GmailUser:          gmailUser,
		GmailAppPassword:   gmailPass,
		GeminiAPIKey:       geminiKey,
		CashfreeAppID:      cfAppID,
		CashfreeSecretKey:  cfSecret,
		CashfreeEnv:        cfEnv,
		CronSecret:         cronSecret,
		AllowedCORSOrigins: origins,
	}
}

func getEnv(key, fallback string) string {
	if v := cleanValue(os.Getenv(key)); v != "" {
		return v
	}
	return fallback
}

// cleanValue trims surrounding whitespace and repeated matching single/double quotes (e.g. ""val"").
func cleanValue(raw string) string {
	s := strings.TrimSpace(raw)
	for len(s) >= 2 {
		if (s[0] == '"' && s[len(s)-1] == '"') || (s[0] == '\'' && s[len(s)-1] == '\'') {
			s = strings.TrimSpace(s[1 : len(s)-1])
			continue
		}
		break
	}
	return s
}

func loadDotEnv(paths ...string) {
	for _, p := range paths {
		f, err := os.Open(p)
		if err != nil {
			continue
		}
		scanner := bufio.NewScanner(f)
		for scanner.Scan() {
			k, v, ok := parseEnvLine(scanner.Text())
			if !ok {
				continue
			}
			if _, exists := os.LookupEnv(k); !exists {
				_ = os.Setenv(k, v)
			}
		}
		_ = f.Close()
	}
}

func parseEnvLine(line string) (string, string, bool) {
	trimmed := strings.TrimSpace(line)
	if trimmed == "" || strings.HasPrefix(trimmed, "#") {
		return "", "", false
	}
	idx := strings.IndexByte(trimmed, '=')
	if idx < 1 {
		return "", "", false
	}
	key := strings.TrimSpace(trimmed[:idx])
	val := strings.TrimSpace(trimmed[idx+1:])
	val = stripInlineComment(val)
	val = cleanValue(val)
	if key == "" {
		return "", "", false
	}
	return key, val, true
}

func stripInlineComment(val string) string {
	inSingle := false
	inDouble := false
	for i := 0; i < len(val); i++ {
		switch val[i] {
		case '\'':
			if !inDouble {
				inSingle = !inSingle
			}
		case '"':
			if !inSingle {
				inDouble = !inDouble
			}
		case '#':
			if !inSingle && !inDouble {
				return strings.TrimSpace(val[:i])
			}
		}
	}
	return val
}
