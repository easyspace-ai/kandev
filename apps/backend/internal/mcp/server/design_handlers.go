package mcp

import (
	"context"
	"encoding/json"

	ws "github.com/kandev/kandev/pkg/websocket"
	"github.com/mark3labs/mcp-go/mcp"
	"github.com/mark3labs/mcp-go/server"
)

func (s *Server) registerDesignTools() {
	s.mcpServer.AddTool(
		mcp.NewTool("design_read_file",
			mcp.WithDescription("Read a file from the design project directory."),
			mcp.WithString("path", mcp.Required(), mcp.Description("File path relative to project root")),
		),
		s.wrapHandler("design_read_file", s.designReadFileHandler()),
	)
	s.mcpServer.AddTool(
		mcp.NewTool("design_write_file",
			mcp.WithDescription("Write a file in the design project directory."),
			mcp.WithString("path", mcp.Required(), mcp.Description("File path relative to project root")),
			mcp.WithString("content", mcp.Required(), mcp.Description("Full file content")),
		),
		s.wrapHandler("design_write_file", s.designWriteFileHandler()),
	)
	s.mcpServer.AddTool(
		mcp.NewTool("design_list_files",
			mcp.WithDescription("List files in the design project tree."),
			mcp.WithString("path", mcp.Description("Optional subdirectory to list")),
		),
		s.wrapHandler("design_list_files", s.designListFilesHandler()),
	)
	s.mcpServer.AddTool(
		mcp.NewTool("design_run_command",
			mcp.WithDescription("Run npm/pnpm/yarn install or build in the design project directory."),
			mcp.WithString("command", mcp.Required(), mcp.Description("Shell command (e.g. npm install, npm run build)")),
		),
		s.wrapHandler("design_run_command", s.designRunCommandHandler()),
	)
	s.mcpServer.AddTool(
		mcp.NewToolWithRawSchema("design_data_schema",
			"Introspect SQLite schema for project data.",
			json.RawMessage(`{"type":"object","properties":{}}`),
		),
		s.wrapHandler("design_data_schema", s.designDataSchemaHandler()),
	)
	s.mcpServer.AddTool(
		mcp.NewTool("design_data_query",
			mcp.WithDescription("Run a read-only SQL query against project data."),
			mcp.WithString("sql", mcp.Required(), mcp.Description("SELECT query")),
		),
		s.wrapHandler("design_data_query", s.designDataQueryHandler()),
	)
	s.mcpServer.AddTool(
		mcp.NewTool("design_data_migrate",
			mcp.WithDescription("Apply a named SQL migration to project data."),
			mcp.WithString("migration_id", mcp.Required(), mcp.Description("Unique migration slug")),
			mcp.WithString("sql", mcp.Required(), mcp.Description("DDL SQL")),
		),
		s.wrapHandler("design_data_migrate", s.designDataMigrateHandler()),
	)
	s.mcpServer.AddTool(
		mcp.NewToolWithRawSchema("design_export_ppt",
			"Export design project to PPT (stub).",
			json.RawMessage(`{"type":"object","properties":{}}`),
		),
		s.wrapHandler("design_export_ppt", s.designExportPPTHandler()),
	)
}

func (s *Server) requireDesignTask() error {
	if s.taskID == "" {
		return errDesignTaskRequired
	}
	return nil
}

var errDesignTaskRequired = mcpError("design tools require a bound design task")

type mcpError string

func (e mcpError) Error() string { return string(e) }

func (s *Server) designReadFileHandler() server.ToolHandlerFunc {
	return func(ctx context.Context, req mcp.CallToolRequest) (*mcp.CallToolResult, error) {
		if err := s.requireDesignTask(); err != nil {
			return mcp.NewToolResultError(err.Error()), nil
		}
		path, err := req.RequireString("path")
		if err != nil {
			return mcp.NewToolResultError("path is required"), nil
		}
		return s.forwardDesignTool(ctx, ws.ActionMCPDesignReadFile, map[string]string{
			mcpKeyTaskID: s.taskID,
			mcpKeyPath:   path,
		})
	}
}

func (s *Server) designWriteFileHandler() server.ToolHandlerFunc {
	return func(ctx context.Context, req mcp.CallToolRequest) (*mcp.CallToolResult, error) {
		if err := s.requireDesignTask(); err != nil {
			return mcp.NewToolResultError(err.Error()), nil
		}
		path, err := req.RequireString("path")
		if err != nil {
			return mcp.NewToolResultError("path is required"), nil
		}
		content := req.GetString("content", "")
		return s.forwardDesignTool(ctx, ws.ActionMCPDesignWriteFile, map[string]string{
			mcpKeyTaskID:  s.taskID,
			mcpKeyPath:    path,
			mcpKeyContent: content,
		})
	}
}

func (s *Server) designListFilesHandler() server.ToolHandlerFunc {
	return func(ctx context.Context, req mcp.CallToolRequest) (*mcp.CallToolResult, error) {
		if err := s.requireDesignTask(); err != nil {
			return mcp.NewToolResultError(err.Error()), nil
		}
		return s.forwardDesignTool(ctx, ws.ActionMCPDesignListFiles, map[string]string{
			mcpKeyTaskID: s.taskID,
			mcpKeyPath:   req.GetString("path", ""),
		})
	}
}

func (s *Server) designRunCommandHandler() server.ToolHandlerFunc {
	return func(ctx context.Context, req mcp.CallToolRequest) (*mcp.CallToolResult, error) {
		if err := s.requireDesignTask(); err != nil {
			return mcp.NewToolResultError(err.Error()), nil
		}
		command, err := req.RequireString("command")
		if err != nil {
			return mcp.NewToolResultError("command is required"), nil
		}
		return s.forwardDesignTool(ctx, ws.ActionMCPDesignRunCommand, map[string]string{
			mcpKeyTaskID: s.taskID,
			"command":    command,
		})
	}
}

func (s *Server) designDataSchemaHandler() server.ToolHandlerFunc {
	return func(ctx context.Context, _ mcp.CallToolRequest) (*mcp.CallToolResult, error) {
		if err := s.requireDesignTask(); err != nil {
			return mcp.NewToolResultError(err.Error()), nil
		}
		return s.forwardDesignTool(ctx, ws.ActionMCPDesignDataSchema, map[string]string{
			mcpKeyTaskID: s.taskID,
		})
	}
}

func (s *Server) designDataQueryHandler() server.ToolHandlerFunc {
	return func(ctx context.Context, req mcp.CallToolRequest) (*mcp.CallToolResult, error) {
		if err := s.requireDesignTask(); err != nil {
			return mcp.NewToolResultError(err.Error()), nil
		}
		sqlText, err := req.RequireString("sql")
		if err != nil {
			return mcp.NewToolResultError("sql is required"), nil
		}
		return s.forwardDesignTool(ctx, ws.ActionMCPDesignDataQuery, map[string]string{
			mcpKeyTaskID: s.taskID,
			"sql":        sqlText,
		})
	}
}

func (s *Server) designDataMigrateHandler() server.ToolHandlerFunc {
	return func(ctx context.Context, req mcp.CallToolRequest) (*mcp.CallToolResult, error) {
		if err := s.requireDesignTask(); err != nil {
			return mcp.NewToolResultError(err.Error()), nil
		}
		migrationID, err := req.RequireString("migration_id")
		if err != nil {
			return mcp.NewToolResultError("migration_id is required"), nil
		}
		sqlText, err := req.RequireString("sql")
		if err != nil {
			return mcp.NewToolResultError("sql is required"), nil
		}
		return s.forwardDesignTool(ctx, ws.ActionMCPDesignDataMigrate, map[string]string{
			mcpKeyTaskID:   s.taskID,
			"migration_id": migrationID,
			"sql":          sqlText,
		})
	}
}

func (s *Server) designExportPPTHandler() server.ToolHandlerFunc {
	return func(ctx context.Context, _ mcp.CallToolRequest) (*mcp.CallToolResult, error) {
		if err := s.requireDesignTask(); err != nil {
			return mcp.NewToolResultError(err.Error()), nil
		}
		return s.forwardDesignTool(ctx, ws.ActionMCPDesignExportPPT, map[string]string{
			mcpKeyTaskID: s.taskID,
		})
	}
}

func (s *Server) forwardDesignTool(ctx context.Context, action string, payload map[string]string) (*mcp.CallToolResult, error) {
	var result map[string]interface{}
	if err := s.backend.RequestPayload(ctx, action, payload, &result); err != nil {
		return mcp.NewToolResultError(err.Error()), nil
	}
	if success, _ := result["success"].(bool); !success {
		if errMsg, _ := result["error"].(string); errMsg != "" {
			return mcp.NewToolResultError(errMsg), nil
		}
	}
	if output, ok := result["output"].(string); ok && output != "" {
		return mcp.NewToolResultText(output), nil
	}
	data, _ := json.MarshalIndent(result, "", "  ")
	return mcp.NewToolResultText(string(data)), nil
}
