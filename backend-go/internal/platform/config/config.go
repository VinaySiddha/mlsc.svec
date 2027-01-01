package config

import (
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
	AllowedCORSOrigins []string
}

// Load reads environment variables with safe defaults for local development and Cloud Run.
func Load() Config {
	port := getEnv("PORT", "8080")
	env := getEnv("APP_ENV", "production")
	projectID := getEnv("FIREBASE_PROJECT_ID", getEnv("NEXT_PUBLIC_FIREBASE_PROJECT_ID", "mlsc-30"))
	bucket := getEnv("FIREBASE_STORAGE_BUCKET", getEnv("NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET", "mlsc-30.firebasestorage.app"))
	credsFile := strings.Trim(strings.TrimSpace(os.Getenv("GOOGLE_APPLICATION_CREDENTIALS")), `"'`)
	jwtSecret := strings.Trim(strings.TrimSpace(os.Getenv("JWT_SECRET")), `"'`)
	gmailUser := strings.Trim(strings.TrimSpace(os.Getenv("GMAIL_USER")), `"'`)
	gmailPass := strings.Trim(strings.TrimSpace(os.Getenv("GMAIL_APP_PASSWORD")), `"'`)
	geminiKey := getEnv("GEMINI_API_KEY", os.Getenv("GOOGLE_API_KEY"))
	cfAppID := strings.Trim(strings.TrimSpace(os.Getenv("CASHFREE_APP_ID")), `"'`)
	cfSecret := strings.Trim(strings.TrimSpace(os.Getenv("CASHFREE_SECRET_KEY")), `"'`)
	cfEnv := strings.ToLower(getEnv("CASHFREE_MODE", getEnv("NEXT_PUBLIC_CASHFREE_MODE", "sandbox")))

	rawOrigins := getEnv(
		"CORS_ALLOWED_ORIGINS",
		"https://mlscsvec.com,https://www.mlscsvec.com,http://localhost:3000,http://localhost:9002",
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
		AllowedCORSOrigins: origins,
	}
}

func getEnv(key, fallback string) string {
	if v := strings.Trim(strings.TrimSpace(os.Getenv(key)), `"'`); v != "" {
		return v
	}
	return fallback
}
