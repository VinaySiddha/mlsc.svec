# syntax=docker/dockerfile:1

FROM golang:1.23-alpine AS builder
WORKDIR /app

ARG TARGET=./cmd/api

RUN apk add --no-cache ca-certificates git

COPY go.mod go.sum ./
RUN go mod download

COPY . .
RUN CGO_ENABLED=0 GOOS=linux GOARCH=amd64 go build -trimpath -ldflags="-s -w" -o /mlsc-service ${TARGET}

FROM gcr.io/distroless/static-debian12:nonroot
WORKDIR /
COPY --from=builder /mlsc-service /mlsc-service

ENV PORT=8080
ENV APP_ENV=production
EXPOSE 8080

USER nonroot:nonroot
ENTRYPOINT ["/mlsc-service"]
