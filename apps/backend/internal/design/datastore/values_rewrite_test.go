package datastore

import (
	"database/sql"
	"testing"

	_ "github.com/mattn/go-sqlite3"
)

func TestRewriteInlineValuesSQL(t *testing.T) {
	tests := []struct {
		name    string
		sql     string
		want    string
		rewrote bool
	}{
		{
			name:    "two column chart rows",
			sql:     "SELECT date, followers FROM (VALUES ('06/27', 125220), ('06/28', 125480)) AS t(date, followers)",
			rewrote: true,
		},
		{
			name:    "single column aggregate",
			sql:     "SELECT SUM(amount) AS gmv FROM (VALUES (128900.0), (96200.0)) AS t(amount)",
			rewrote: true,
		},
		{
			name:    "plain select unchanged",
			sql:     "SELECT 128500 AS total, 12.5 AS growth_pct",
			rewrote: false,
		},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			got, rewrote := rewriteInlineValuesSQL(tc.sql)
			if rewrote != tc.rewrote {
				t.Fatalf("rewrote = %v, want %v; sql=%q", rewrote, tc.rewrote, got)
			}
			if !rewrote {
				return
			}
			db, err := sql.Open("sqlite3", ":memory:")
			if err != nil {
				t.Fatal(err)
			}
			defer func() { _ = db.Close() }()
			if _, err := db.Exec(got); err != nil {
				t.Fatalf("rewritten sql invalid: %v\nsql=%q", err, got)
			}
		})
	}
}

func TestRunQueryWithInlineValues(t *testing.T) {
	db, err := sql.Open("sqlite3", ":memory:")
	if err != nil {
		t.Fatal(err)
	}
	defer func() { _ = db.Close() }()

	sqlText := "SELECT platform, followers FROM (VALUES ('抖音', 48500), ('微信', 32500)) AS t(platform, followers)"
	result, err := RunQuery(t.Context(), db, QueryOptions{SQL: sqlText})
	if err != nil {
		t.Fatalf("RunQuery: %v", err)
	}
	if result.RowCount != 2 {
		t.Fatalf("rowCount = %d, want 2", result.RowCount)
	}
}
