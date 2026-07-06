package previewdata

import "testing"

func TestMintAndParseToken(t *testing.T) {
	projectID := "72d27fc2-adc0-43c3-b5db-f6b392597848"
	token, err := MintToken(projectID)
	if err != nil {
		t.Fatal(err)
	}
	if token == "" {
		t.Fatal("expected non-empty token")
	}
	got, err := ParseProjectID(token)
	if err != nil {
		t.Fatal(err)
	}
	if got != projectID {
		t.Fatalf("ParseProjectID = %q, want %q", got, projectID)
	}
}

func TestMintTokenRequiresProjectID(t *testing.T) {
	if _, err := MintToken(""); err == nil {
		t.Fatal("expected error for empty project id")
	}
}
