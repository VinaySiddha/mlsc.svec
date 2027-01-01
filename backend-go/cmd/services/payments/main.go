package main

import (
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/app"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/modules/ai"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/modules/ats"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/modules/health"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/modules/jobs"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/modules/payments"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/modules/quizzes"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/config"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/firebase"
)

// Standalone Payments, Jobs, Quizzes & ATS Microservice.
func main() {
	cfg := config.Load()
	cf := payments.CashfreeConfig{
		AppID:     cfg.CashfreeAppID,
		SecretKey: cfg.CashfreeSecretKey,
		Env:       cfg.CashfreeEnv,
	}

	app.RunService("payments-service", func(fb *firebase.Client) []app.Module {
		return []app.Module{
			health.NewModule(fb.Firestore),
			payments.NewModule(fb.Firestore, cf),
			ats.NewModule(fb.Firestore),
			jobs.NewModule(fb.Firestore),
			quizzes.NewModule(fb.Firestore),
			ai.NewModule(cfg.GeminiAPIKey),
		}
	})
}
