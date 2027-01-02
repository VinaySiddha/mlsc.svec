package main

import (
	"context"
	"time"

	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/app"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/modules/ai"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/modules/applications"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/modules/ats"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/modules/auth"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/modules/community"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/modules/events"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/modules/health"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/modules/home"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/modules/jobs"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/modules/notifications"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/modules/operations"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/modules/payments"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/modules/profile"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/modules/quizzes"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/modules/settings"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/modules/storage"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/modules/team"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/modules/users"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/config"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/firebase"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/mailer"
)

// Unified gateway entrypoint: mounts all 18 feature modules into one lightweight
// Cloud Run free-tier container. Any subset can also run independently via cmd/services/<name>.
func main() {
	cfg := config.Load()
	mail := mailer.New(cfg.GmailUser, cfg.GmailAppPassword)
	cf := payments.CashfreeConfig{
		AppID:     cfg.CashfreeAppID,
		SecretKey: cfg.CashfreeSecretKey,
		Env:       cfg.CashfreeEnv,
	}

	app.RunService("mlsc-api-gateway", func(fb *firebase.Client) []app.Module {
		evMod := events.NewModule(fb.Firestore).WithMailer(mail).WithCronSecret(cfg.CronSecret)
		if mail.Configured() {
			evMod.StartScheduler(context.Background(), 4*time.Hour)
		}
		return []app.Module{
			health.NewModule(fb.Firestore),
			auth.NewModule(fb.Auth, fb.Firestore, cfg.JWTSecret, cfg.Env).WithMailer(mail),
			storage.NewModule(fb),
			ai.NewModule(cfg.GeminiAPIKey),
			evMod,
			profile.NewModule(fb.Firestore),
			users.NewModule(fb.Firestore).WithMailer(mail),
			applications.NewModule(fb.Firestore).WithMailer(mail),
			team.NewModule(fb.Firestore).WithMailer(mail),
			home.NewModule(fb.Firestore),
			settings.NewModule(fb.Firestore),
			notifications.NewModule(fb.Firestore, mail),
			payments.NewModule(fb.Firestore, cf).WithMailer(mail),
			operations.NewModule(fb.Firestore).WithMailer(mail).WithHealthFlags(cfg.GeminiAPIKey != ""),
			quizzes.NewModule(fb.Firestore),
			jobs.NewModule(fb.Firestore),
			community.NewModule(fb.Firestore),
			ats.NewModule(fb.Firestore).WithDeps(cfg.GeminiAPIKey, mail),
		}
	})
}
