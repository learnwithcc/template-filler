# Template Filler

A simple, dark-themed web app for populating markdown templates with variables. Supports both single-item editing and bulk CSV processing.

## Features

### Single Mode
- Paste any markdown template with `{VARIABLE}` or `{{VARIABLE}}` placeholders
- Variables are auto-extracted and displayed as input fields
- Live preview updates as you type
- One-click copy to clipboard
- LocalStorage persistence (your template survives page refresh)

### Bulk Mode (CSV Processing)
- Same template input as single mode
- Upload CSV file via drag & drop or file picker
- Column headers automatically map to template variables (case-insensitive)
- Visual feedback showing which columns match which variables
- Preview table showing your data
- Process all rows with one click
- Download results as CSV with `POPULATED_TEMPLATE` column appended

## Use Cases

- **API Documentation**: Fill in endpoint templates with different parameters
- **Email Templates**: Generate personalized emails from a contact list
- **Code Generation**: Create boilerplate code with variable substitution
- **Research Queries**: Generate multiple search queries from a list of topics
- **Content Creation**: Batch-generate social posts, product descriptions, etc.

## Tech Stack

- React 18 + TypeScript
- Vite
- Tailwind CSS v4 (via @tailwindcss/vite plugin)

## Getting Started

```bash
# Install dependencies
npm install

# Start dev server
npm run dev

# Build for production
npm run build
```

## Variable Syntax

Both single and double brace formats are supported:

```markdown
# Hello {NAME}

Welcome to {{COMPANY}}! Your role is {ROLE}.
```

Variables must be:
- UPPERCASE letters, numbers, and underscores
- Start with a letter
- Examples: `{NAME}`, `{TOOL_NAME}`, `{{API_KEY_2}}`

## CSV Format

For bulk processing, your CSV should have column headers matching your template variables:

```csv
NAME,COMPANY,ROLE
Alice,Acme Corp,Engineer
Bob,TechCo,Designer
Carol,StartupXYZ,Manager
```

The app will:
1. Parse your CSV
2. Match columns to template variables (case-insensitive)
3. Show green badges for matched columns, amber for unmatched
4. Generate a populated template for each row
5. Export as CSV with original columns + `POPULATED_TEMPLATE`

## License

MIT
