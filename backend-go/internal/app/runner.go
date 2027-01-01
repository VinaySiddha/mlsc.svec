package app

import (
	"context"
	"errors"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/config"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/firebase"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/middleware"
)

// RunService boots any set of Modules (1 module = standalone microservice, all modules = unified gateway).
func RunService(serviceName string, buildModules func(fb *firebase.Client) []Module) {
	slog.SetDefault(slog.New(slog.NewJSONHandler(os.Stdout, &slog.HandlerOptions{
		Level: slog.LevelInfo,
	})))

	cfg := config.Load()

	ctx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
	defer cancel()

	fbClient, err := firebase.New(ctx, cfg)
	if err != nil {
		slog.Error("fatal: failed to initialize firebase", "service", serviceName, "err", err)
		os.Exit(1)
	}
	defer fbClient.Close()

	authMW := middleware.NewAuthenticator(fbClient.Auth, cfg.JWTSecret).WithFirestore(fbClient.Firestore)
	router := NewRouter(cfg, authMW, buildModules(fbClient))

	srv := &http.Server{
		Addr:         ":" + cfg.Port,
		Handler:      router,
		ReadTimeout:  15 * time.Second,
		WriteTimeout: 30 * time.Second,
		IdleTimeout:  60 * time.Second,
	}

	go func() {
		slog.Info("service started", "service", serviceName, "addr", srv.Addr, "project", cfg.FirebaseProjectID)
		if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			slog.Error("server exited with error", "service", serviceName, "err", err)
			os.Exit(1)
		}
	}()

	stop := make(chan os.Signal, 1)
	signal.Notify(stop, syscall.SIGINT, syscall.SIGTERM)
	<-stop

	slog.Info("shutting down gracefully", "service", serviceName)
	shutdownCtx, shutdownCancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer shutdownCancel()
	if err := srv.Shutdown(shutdownCtx); err != nil {
		slog.Error("graceful shutdown error", "service", serviceName, "err", err)
	}
	slog.Info("service stopped cleanly", "service", serviceName)
}
