package events

import (
	"bytes"
	"context"
	"encoding/csv"
	"fmt"
	"regexp"
	"sort"
	"strings"
	"sync"

	"github.com/xuri/excelize/v2"
)

var nonSlug = regexp.MustCompile(`[^a-z0-9]+`)

type Service struct {
	repo *Repository
}

func NewService(repo *Repository) *Service {
	return &Service{repo: repo}
}

func (s *Service) ListEvents(ctx context.Context) ([]Event, error) {
	return s.repo.ListEvents(ctx)
}

func (s *Service) GetEvent(ctx context.Context, id string) (*Event, error) {
	return s.repo.GetEvent(ctx, id)
}

func (s *Service) CreateEvent(ctx context.Context, req UpsertEventRequest) (string, error) {
	return s.repo.CreateEvent(ctx, req)
}

func (s *Service) UpdateEvent(ctx context.Context, id string, req UpsertEventRequest) error {
	return s.repo.UpdateEvent(ctx, id, req)
}

func (s *Service) DeleteEvent(ctx context.Context, id string) error {
	return s.repo.DeleteEvent(ctx, id)
}

// ListEventsWithStats concurrently aggregates registration/check-in counts per event.
func (s *Service) ListEventsWithStats(ctx context.Context) ([]EventWithStats, error) {
	evts, err := s.repo.ListEvents(ctx)
	if err != nil {
		return nil, err
	}

	out := make([]EventWithStats, len(evts))
	var wg sync.WaitGroup
	sem := make(chan struct{}, 8) // bounded concurrency

	for i, ev := range evts {
		wg.Add(1)
		go func(idx int, e Event) {
			defer wg.Done()
			sem <- struct{}{}
			defer func() { <-sem }()

			total, checkedIn, _ := s.repo.GetEventCounts(ctx, e.ID)
			out[idx] = EventWithStats{
				Event:             e,
				RegistrationCount: total,
				CheckedInCount:    checkedIn,
			}
		}(i, ev)
	}
	wg.Wait()
	return out, nil
}

func (s *Service) ListRegistrations(ctx context.Context, eventID string) ([]Registration, error) {
	return s.repo.ListRegistrations(ctx, eventID)
}

func (s *Service) SetCheckIn(ctx context.Context, eventID, regID string, checkedIn bool) (string, error) {
	return s.repo.SetCheckIn(ctx, eventID, regID, checkedIn)
}

// NeutralizeSpreadsheetCell prevents Excel/CSV formula injection (=, +, -, @, tab, CR).
func NeutralizeSpreadsheetCell(val string) string {
	if val == "" {
		return ""
	}
	switch val[0] {
	case '=', '+', '-', '@', '\t', '\r':
		return "'" + val
	default:
		return val
	}
}

// ExportFilename builds a safe downloadable filename for .xlsx or .csv exports.
func ExportFilename(title, ext string) string {
	slug := nonSlug.ReplaceAllString(strings.ToLower(strings.TrimSpace(title)), "-")
	slug = strings.Trim(slug, "-")
	if slug == "" {
		slug = "event"
	}
	return fmt.Sprintf("%s-registrations.%s", slug, ext)
}

// BuildRegistrationsXLSX produces a styled 2-sheet workbook: Registrants + Branch & Year Summary.
func BuildRegistrationsXLSX(ev Event, regs []Registration) ([]byte, error) {
	f := excelize.NewFile()
	defer func() { _ = f.Close() }()

	sheet1 := "Registrants"
	f.SetSheetName("Sheet1", sheet1)

	headers := []string{"#", "Name", "Roll No", "Email", "Phone", "Branch", "Year", "Status", "Check-in Time", "Registered At"}
	for col, h := range headers {
		cell, _ := excelize.CoordinatesToCellName(col+1, 1)
		_ = f.SetCellValue(sheet1, cell, h)
	}

	headerStyle, _ := f.NewStyle(&excelize.Style{
		Font:      &excelize.Font{Bold: true, Color: "#FFFFFF"},
		Fill:      excelize.Fill{Type: "pattern", Color: []string{"#1A73E8"}, Pattern: 1},
		Alignment: &excelize.Alignment{Horizontal: "left", Vertical: "center"},
	})
	_ = f.SetCellStyle(sheet1, "A1", "J1", headerStyle)
	_ = f.SetPanes(sheet1, &excelize.Panes{Freeze: true, YSplit: 1, TopLeftCell: "A2"})
	_ = f.AutoFilter(sheet1, "A1:J1", nil)

	branchCounts := map[string][2]int{}
	yearCounts := map[string][2]int{}
	totalPresent := 0

	for i, r := range regs {
		row := i + 2
		statusLabel := "Absent"
		if r.CheckedIn {
			statusLabel = "Present"
			totalPresent++
		}
		values := []any{
			i + 1,
			NeutralizeSpreadsheetCell(r.Name),
			NeutralizeSpreadsheetCell(r.RollNo),
			NeutralizeSpreadsheetCell(r.Email),
			NeutralizeSpreadsheetCell(r.Phone),
			NeutralizeSpreadsheetCell(r.Branch),
			NeutralizeSpreadsheetCell(r.YearOfStudy),
			statusLabel,
			NeutralizeSpreadsheetCell(dashIfEmpty(r.CheckedInAt)),
			NeutralizeSpreadsheetCell(dashIfEmpty(r.RegisteredAt)),
		}
		for col, v := range values {
			cell, _ := excelize.CoordinatesToCellName(col+1, row)
			_ = f.SetCellValue(sheet1, cell, v)
		}

		b := dashIfEmpty(r.Branch)
		bc := branchCounts[b]
		bc[0]++
		if r.CheckedIn {
			bc[1]++
		}
		branchCounts[b] = bc

		y := dashIfEmpty(r.YearOfStudy)
		yc := yearCounts[y]
		yc[0]++
		if r.CheckedIn {
			yc[1]++
		}
		yearCounts[y] = yc
	}

	// Sheet 2: Summary
	sheet2 := "Branch & Year Summary"
	_, _ = f.NewSheet(sheet2)
	_ = f.SetCellValue(sheet2, "A1", "Event")
	_ = f.SetCellValue(sheet2, "B1", NeutralizeSpreadsheetCell(ev.Title))
	_ = f.SetCellValue(sheet2, "A2", "Total Registered")
	_ = f.SetCellValue(sheet2, "B2", len(regs))
	_ = f.SetCellValue(sheet2, "A3", "Present")
	_ = f.SetCellValue(sheet2, "B3", totalPresent)
	_ = f.SetCellValue(sheet2, "A4", "Absent")
	_ = f.SetCellValue(sheet2, "B4", len(regs)-totalPresent)
	rate := "0%"
	if len(regs) > 0 {
		rate = fmt.Sprintf("%d%%", int(float64(totalPresent)/float64(len(regs))*100+0.5))
	}
	_ = f.SetCellValue(sheet2, "A5", "Attendance Rate")
	_ = f.SetCellValue(sheet2, "B5", rate)

	rowPtr := 7
	writeSummarySection(f, sheet2, &rowPtr, "Branch", branchCounts)
	rowPtr++
	writeSummarySection(f, sheet2, &rowPtr, "Year", yearCounts)

	buf, err := f.WriteToBuffer()
	if err != nil {
		return nil, fmt.Errorf("write xlsx buffer: %w", err)
	}
	return buf.Bytes(), nil
}

func writeSummarySection(f *excelize.File, sheet string, rowPtr *int, label string, counts map[string][2]int) {
	_ = f.SetCellValue(sheet, fmt.Sprintf("A%d", *rowPtr), label)
	_ = f.SetCellValue(sheet, fmt.Sprintf("B%d", *rowPtr), "Registered")
	_ = f.SetCellValue(sheet, fmt.Sprintf("C%d", *rowPtr), "Present")
	_ = f.SetCellValue(sheet, fmt.Sprintf("D%d", *rowPtr), "Absent")
	*rowPtr++

	keys := make([]string, 0, len(counts))
	for k := range counts {
		keys = append(keys, k)
	}
	sort.Strings(keys)

	for _, k := range keys {
		c := counts[k]
		_ = f.SetCellValue(sheet, fmt.Sprintf("A%d", *rowPtr), NeutralizeSpreadsheetCell(k))
		_ = f.SetCellValue(sheet, fmt.Sprintf("B%d", *rowPtr), c[0])
		_ = f.SetCellValue(sheet, fmt.Sprintf("C%d", *rowPtr), c[1])
		_ = f.SetCellValue(sheet, fmt.Sprintf("D%d", *rowPtr), c[0]-c[1])
		*rowPtr++
	}
}

// BuildRegistrationsCSV creates a formula-safe CSV export.
func BuildRegistrationsCSV(regs []Registration) ([]byte, error) {
	var buf bytes.Buffer
	w := csv.NewWriter(&buf)
	_ = w.Write([]string{"Name", "Roll No", "Email", "Phone", "Branch", "Year", "Status", "Check-in Time", "Registered At"})
	for _, r := range regs {
		status := "Absent"
		if r.CheckedIn {
			status = "Present"
		}
		_ = w.Write([]string{
			NeutralizeSpreadsheetCell(r.Name),
			NeutralizeSpreadsheetCell(r.RollNo),
			NeutralizeSpreadsheetCell(r.Email),
			NeutralizeSpreadsheetCell(r.Phone),
			NeutralizeSpreadsheetCell(r.Branch),
			NeutralizeSpreadsheetCell(r.YearOfStudy),
			status,
			NeutralizeSpreadsheetCell(r.CheckedInAt),
			NeutralizeSpreadsheetCell(r.RegisteredAt),
		})
	}
	w.Flush()
	return buf.Bytes(), w.Error()
}

func dashIfEmpty(s string) string {
	if strings.TrimSpace(s) == "" {
		return "—"
	}
	return s
}
