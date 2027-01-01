package mailer

import (
	"crypto/tls"
	"errors"
	"fmt"
	"net/smtp"
	"strings"
)

// Client sends HTML emails via Gmail SMTP (smtp.gmail.com:587) with STARTTLS.
type Client struct {
	user     string
	password string
	host     string
	port     string
}

func New(user, appPassword string) *Client {
	return &Client{
		user:     strings.TrimSpace(user),
		password: strings.TrimSpace(appPassword),
		host:     "smtp.gmail.com",
		port:     "587",
	}
}

func (c *Client) Configured() bool {
	return c != nil && c.user != "" && c.password != ""
}

// sanitizeHeader removes CR/LF to prevent SMTP header injection.
func sanitizeHeader(s string) string {
	r := strings.NewReplacer("\r", "", "\n", "")
	return strings.TrimSpace(r.Replace(s))
}

const DefaultSenderName = "MLSC SVEC"

// BuildMessage constructs an RFC 5322 HTML email message with "MLSC SVEC" as the display name.
func BuildMessage(from, to, subject, htmlBody string) []byte {
	cleanFrom := sanitizeHeader(from)
	fromHeader := fmt.Sprintf(`"%s" <%s>`, DefaultSenderName, cleanFrom)
	headers := []string{
		"From: " + fromHeader,
		"To: " + sanitizeHeader(to),
		"Subject: " + sanitizeHeader(subject),
		"MIME-Version: 1.0",
		`Content-Type: text/html; charset="UTF-8"`,
	}
	return []byte(strings.Join(headers, "\r\n") + "\r\n\r\n" + htmlBody)
}

func (c *Client) SendHTML(to, subject, htmlBody string) error {
	if !c.Configured() {
		return errors.New("smtp mailer not configured (GMAIL_USER / GMAIL_APP_PASSWORD missing)")
	}
	to = sanitizeHeader(to)
	if to == "" || !strings.Contains(to, "@") {
		return errors.New("invalid recipient email")
	}

	addr := c.host + ":" + c.port
	msg := BuildMessage(c.user, to, subject, htmlBody)

	conn, err := smtp.Dial(addr)
	if err != nil {
		return fmt.Errorf("smtp dial: %w", err)
	}
	defer func() { _ = conn.Close() }()

	if ok, _ := conn.Extension("STARTTLS"); ok {
		if err := conn.StartTLS(&tls.Config{ServerName: c.host, MinVersion: tls.VersionTLS12}); err != nil {
			return fmt.Errorf("smtp starttls: %w", err)
		}
	}
	auth := smtp.PlainAuth("", c.user, c.password, c.host)
	if err := conn.Auth(auth); err != nil {
		return fmt.Errorf("smtp auth: %w", err)
	}
	if err := conn.Mail(c.user); err != nil {
		return fmt.Errorf("smtp mail from: %w", err)
	}
	if err := conn.Rcpt(to); err != nil {
		return fmt.Errorf("smtp rcpt to: %w", err)
	}
	w, err := conn.Data()
	if err != nil {
		return fmt.Errorf("smtp data: %w", err)
	}
	if _, err := w.Write(msg); err != nil {
		return fmt.Errorf("smtp write: %w", err)
	}
	if err := w.Close(); err != nil {
		return fmt.Errorf("smtp close data: %w", err)
	}
	return conn.Quit()
}
