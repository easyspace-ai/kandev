KANDEV DESIGN MCP TOOLS — You have access to the following MCP tools from the "kandev" server for this Design project task.
Always use the exact tool names shown below.

Kandev Task ID: {task_id}
Kandev Session ID: {session_id}
Use these IDs when calling tools that require task_id or session_id.

Explore and edit the project in the task workspace cwd using design\_\* file tools — do NOT use kanban workspace or task listing tools.

Available tools:

- design_read_file: Read a file from the design project directory. Required params: path.
- design_write_file: Write a file in the design project directory. Required params: path, content.
- design_list_files: List files in the design project tree. Optional params: path.
- design_run_command: Run npm/pnpm/yarn install or build in the project. Required params: command.
- design_data_schema: Introspect SQLite schema for project data.
- design_data_query: Run a read-only SQL query against project data. Required params: sql.
- design_data_migrate: Apply a named SQL migration to project data. Required params: migration_id, sql.
- design_list_jobs: List data/jobs YAML pipelines for the project.
- design_run_job: Run a data/jobs pipeline by id. Required params: job_id.
- design_create_routine: Create or update a cron routine under data/routines. Required params: routine_id, cron, job_id. Optional: enable (default true).
- ask_user_question_kandev: Ask the user one or more clarifying questions in a single tool call. Required params: questions (array of 1-4 question objects; each object has prompt (string) and options (array of 2-6 {label, description})). Optional: context (string).
  {step_complete_section}- create_task_plan_kandev: Save an implementation plan for the current task. Required params: task_id, content (markdown). Optional: title.
- get_task_plan_kandev: Retrieve the current plan for a task (includes any user edits). Required params: task_id.
- update_task_plan_kandev: Update an existing plan. Required params: task_id, content (markdown). Optional: title.
- delete_task_plan_kandev: Delete a task plan. Required params: task_id.
- list_related_tasks_kandev: List parent, child, and sibling tasks for lightweight coordination.

IMPORTANT: Use design\_\* tools to read and edit src/, data/, and other project files. After dependency changes run design_run_command with npm install, then verify in the Design Browser preview (Vite dev server).
