package events

import (
	"bytes"
	"strings"
	"testing"

	"github.com/xuri/excelize/v2"
)

func TestNeutralizeSpreadsheetCell(t *testing.T) {
	cases := []struct {
		in, want string
	}{
		{"", ""},
		{"Alice", "Alice"},
		{"=CMD()|calc", "'=CMD()|calc"},
		{"+1+1", "'+1+1"},
		{"-2+3", "'-2+3"},
		{"@SUM(A1)", "'@SUM(A1)"},
		{"\tcmd", "'\tcmd"},
	}
	for _, tc := range cases {
		if got := NeutralizeSpreadsheetCell(tc.in); got != tc.want {
			t.Errorf("NeutralizeSpreadsheetCell(%q) = %q, want %q", tc.in, got, tc.want)
		}
	}
}

func TestExportFilename(t *testing.T) {
	got := ExportFilename("AI / ML: Bootcamp @2027!!", "xlsx")
	if got != "ai-ml-bootcamp-2027-registrations.xlsx" {
		t.Fatalf("unexpected filename: %q", got)
	}
	if empty := ExportFilename("   ", "csv"); empty != "event-registrations.csv" {
		t.Fatalf("unexpected empty filename: %q", empty)
	}
}

func TestBuildRegistrationsXLSX(t *testing.T) {
	ev := Event{ID: "e1", Title: "AI Hack 2027"}
	regs := []Registration{
		{ID: "1", Name: "=CMD()|calc", RollNo: "22A81A0501", Email: "a@example.com", Branch: "CSE", YearOfStudy: "3rd", CheckedIn: true},
		{ID: "2", Name: "Bob", RollNo: "22A81A0502", Email: "b@example.com", Branch: "ECE", YearOfStudy: "2nd", CheckedIn: false},
	}

	raw, err := BuildRegistrationsXLSX(ev, regs)
	if err != nil {
		t.Fatalf("BuildRegistrationsXLSX error: %v", err)
	}
	f, err := excelize.OpenReader(bytes.NewReader(raw))
	if err != nil {
		t.Fatalf("open generated xlsx: %v", err)
	}
	defer func() { _ = f.Close() }()

	sheets := f.GetSheetList()
	if len(sheets) != 2 || sheets[0] != "Registrants" || sheets[1] != "Branch & Year Summary" {
		t.Fatalf("unexpected sheets: %v", sheets)
	}
	val, _ := f.GetCellValue("Registrants", "B2")
	if val != "'=CMD()|calc" {
		t.Fatalf("formula injection not neutralized: got %q", val)
	}
	rate, _ := f.GetCellValue("Branch & Year Summary", "B5")
	if rate != "50%" {
		t.Fatalf("expected 50%% attendance rate, got %q", rate)
	}
}

func TestBuildRegistrationsCSV(t *testing.T) {
	raw, err := BuildRegistrationsCSV([]Registration{
		{Name: "=HYPERLINK(\"http://evil\")", Branch: "CSE, A", CheckedIn: true},
	})
	if err != nil {
		t.Fatalf("BuildRegistrationsCSV error: %v", err)
	}
	s := string(raw)
	if !strings.Contains(s, "'=HYPERLINK") {
		t.Fatalf("expected neutralized formula in CSV: %s", s)
	}
	if !strings.Contains(s, "\"CSE, A\"") {
		t.Fatalf("expected quoted comma value in CSV: %s", s)
	}
}
