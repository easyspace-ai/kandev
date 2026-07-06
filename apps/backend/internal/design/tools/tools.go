// Package tools exposes Design agent tool metadata for Kandev Agent integration.
// Tool handlers delegate to /api/v1/design/* — agents should use these names
// when operating inside a Design task context.
package tools

// Tool names registered for Design workspace tasks.
const (
	ReadFile      = "design_read_file"
	WriteFile     = "design_write_file"
	ListFiles     = "design_list_files"
	RunCommand    = "design_run_command"
	DataSchema    = "design_data_schema"
	DataQuery     = "design_data_query"
	DataMigrate   = "design_data_migrate"
	ExportPPT     = "design_export_ppt" // Phase 5 stub
	ListJobs      = "design_list_jobs"
	RunJob        = "design_run_job"
	CreateRoutine = "design_create_routine"
)

const toolKeyDescription = "description"
const toolKeyName = "name"

// Definitions returns MCP-style tool descriptors for design tasks.
func Definitions() []map[string]any {
	return []map[string]any{
		{toolKeyName: ReadFile, toolKeyDescription: "Read a file from the design project directory"},
		{toolKeyName: WriteFile, toolKeyDescription: "Write a file in the design project directory"},
		{toolKeyName: ListFiles, toolKeyDescription: "List files in the design project tree"},
		{toolKeyName: RunCommand, toolKeyDescription: "Run npm install or build in the design project"},
		{toolKeyName: DataSchema, toolKeyDescription: "Introspect SQLite schema for project data"},
		{toolKeyName: DataQuery, toolKeyDescription: "Run a read-only SQL query against project data"},
		{toolKeyName: DataMigrate, toolKeyDescription: "Apply a named SQL migration to project data"},
		{toolKeyName: ExportPPT, toolKeyDescription: "Export design project to PPT (stub)"},
		{toolKeyName: ListJobs, toolKeyDescription: "List data/jobs YAML pipelines for the project"},
		{toolKeyName: RunJob, toolKeyDescription: "Run a data/jobs pipeline by id"},
		{toolKeyName: CreateRoutine, toolKeyDescription: "Create or update a cron routine under data/routines"},
	}
}
