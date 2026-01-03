import { useState, useMemo, useCallback, useEffect, useRef } from 'react'

// ============================================================================
// Utility Functions
// ============================================================================

// Extract variables from template - supports {VAR}, {{VAR}}, and {VAR_NAME} formats
function extractVariables(template: string): string[] {
  const regex = /\{\{?([A-Z][A-Z0-9_]*)\}?\}/g
  const matches = new Set<string>()
  let match
  while ((match = regex.exec(template)) !== null) {
    matches.add(match[1])
  }
  return Array.from(matches)
}

// Replace variables in template with values
function populateTemplate(template: string, values: Record<string, string>): string {
  let result = template
  for (const [key, value] of Object.entries(values)) {
    // Replace both {VAR} and {{VAR}} formats
    const singleBraceRegex = new RegExp(`\\{${key}\\}`, 'g')
    const doubleBraceRegex = new RegExp(`\\{\\{${key}\\}\\}`, 'g')
    result = result.replace(doubleBraceRegex, value)
    result = result.replace(singleBraceRegex, value)
  }
  return result
}

// Parse CSV string into array of objects
function parseCSV(csv: string): { headers: string[], rows: Record<string, string>[] } {
  const lines = csv.trim().split('\n')
  if (lines.length === 0) return { headers: [], rows: [] }

  // Parse header row
  const headers = parseCSVLine(lines[0])

  // Parse data rows
  const rows = lines.slice(1).map(line => {
    const values = parseCSVLine(line)
    const row: Record<string, string> = {}
    headers.forEach((header, i) => {
      row[header] = values[i] || ''
    })
    return row
  }).filter(row => Object.values(row).some(v => v.trim())) // Filter empty rows

  return { headers, rows }
}

// Parse a single CSV line (handles quoted values)
function parseCSVLine(line: string): string[] {
  const result: string[] = []
  let current = ''
  let inQuotes = false

  for (let i = 0; i < line.length; i++) {
    const char = line[i]

    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"'
        i++ // Skip next quote
      } else {
        inQuotes = !inQuotes
      }
    } else if (char === ',' && !inQuotes) {
      result.push(current.trim())
      current = ''
    } else {
      current += char
    }
  }
  result.push(current.trim())

  return result
}

// Generate CSV string from data
function generateCSV(headers: string[], rows: Record<string, string>[]): string {
  const escapeCSV = (value: string) => {
    if (value.includes(',') || value.includes('"') || value.includes('\n')) {
      return `"${value.replace(/"/g, '""')}"`
    }
    return value
  }

  const headerLine = headers.map(escapeCSV).join(',')
  const dataLines = rows.map(row =>
    headers.map(h => escapeCSV(row[h] || '')).join(',')
  )

  return [headerLine, ...dataLines].join('\n')
}

// Local storage helpers
const STORAGE_KEY = 'template-filler-data'
const BULK_STORAGE_KEY = 'template-filler-bulk-data'

interface StoredData {
  template: string
  values: Record<string, string>
}

interface BulkStoredData {
  template: string
}

function loadFromStorage(): StoredData | null {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    return stored ? JSON.parse(stored) : null
  } catch {
    return null
  }
}

function saveToStorage(data: StoredData) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
  } catch {
    // Ignore storage errors
  }
}

function loadBulkFromStorage(): BulkStoredData | null {
  try {
    const stored = localStorage.getItem(BULK_STORAGE_KEY)
    return stored ? JSON.parse(stored) : null
  } catch {
    return null
  }
}

function saveBulkToStorage(data: BulkStoredData) {
  try {
    localStorage.setItem(BULK_STORAGE_KEY, JSON.stringify(data))
  } catch {
    // Ignore storage errors
  }
}

// Default template for first-time users
const DEFAULT_TEMPLATE = `# Research Query: {TOOL_NAME}

## Context
Researching {TOOL_NAME} for the NeuroSaaS tools directory.

## Variables Demo
- Tool: {TOOL_NAME}
- Category: {CATEGORY}
- Double braces also work: {{TOOL_NAME}}

Paste your own template to get started!`

// ============================================================================
// Single Mode Component
// ============================================================================

function SingleMode({ template, setTemplate }: { template: string, setTemplate: (t: string) => void }) {
  const [values, setValues] = useState<Record<string, string>>({})
  const [copied, setCopied] = useState(false)
  const [initialized, setInitialized] = useState(false)

  // Load from storage on mount
  useEffect(() => {
    const stored = loadFromStorage()
    if (stored) {
      setTemplate(stored.template)
      setValues(stored.values)
    } else if (!template) {
      setTemplate(DEFAULT_TEMPLATE)
    }
    setInitialized(true)
  }, [])

  // Save to storage when template or values change
  useEffect(() => {
    if (initialized) {
      saveToStorage({ template, values })
    }
  }, [template, values, initialized])

  // Extract variables from current template
  const variables = useMemo(() => extractVariables(template), [template])

  // Generate populated output
  const output = useMemo(() => populateTemplate(template, values), [template, values])

  // Count unfilled variables
  const unfilledCount = useMemo(() => {
    return variables.filter(v => !values[v]?.trim()).length
  }, [variables, values])

  // Handle value change for a variable
  const handleValueChange = useCallback((variable: string, value: string) => {
    setValues(prev => ({ ...prev, [variable]: value }))
  }, [])

  // Copy populated template to clipboard
  const handleCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(output)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch (err) {
      console.error('Failed to copy:', err)
    }
  }, [output])

  // Clear all values
  const handleClear = useCallback(() => {
    setValues({})
  }, [])

  return (
    <main className="flex-1 flex">
      {/* Template Editor - 2/3 width */}
      <div className="w-2/3 flex flex-col border-r border-zinc-800">
        {/* Template Input */}
        <div className="flex-1 flex flex-col p-4">
          <label className="text-sm font-medium text-zinc-400 mb-2 flex items-center gap-2">
            <span>Template</span>
            <span className="text-xs text-zinc-600">
              Use {'{VAR}'} or {'{{VAR}}'} for variables
            </span>
          </label>
          <textarea
            value={template}
            onChange={(e) => setTemplate(e.target.value)}
            placeholder="Paste your markdown template here..."
            className="flex-1 w-full bg-zinc-900 border border-zinc-800 rounded-lg p-4 text-zinc-100 placeholder-zinc-600 resize-none focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            spellCheck={false}
          />
        </div>

        {/* Output Preview */}
        <div className="h-1/3 flex flex-col p-4 border-t border-zinc-800 bg-zinc-900/50">
          <div className="flex items-center justify-between mb-2">
            <label className="text-sm font-medium text-zinc-400">
              Output Preview
            </label>
            <button
              onClick={handleCopy}
              disabled={!output.trim()}
              className={`px-4 py-2 text-sm font-medium rounded-lg transition-all ${
                copied
                  ? 'bg-green-600 text-white'
                  : 'bg-blue-600 hover:bg-blue-500 text-white disabled:bg-zinc-700 disabled:text-zinc-500'
              }`}
            >
              {copied ? '✓ Copied!' : 'Copy Output'}
            </button>
          </div>
          <pre className="flex-1 overflow-auto bg-zinc-950 border border-zinc-800 rounded-lg p-4 text-sm text-zinc-300 whitespace-pre-wrap">
            {output || 'Output will appear here...'}
          </pre>
        </div>
      </div>

      {/* Variables Panel - 1/3 width */}
      <div className="w-1/3 flex flex-col bg-zinc-900/30">
        <div className="p-4 border-b border-zinc-800 flex items-center justify-between">
          <h2 className="text-sm font-medium text-zinc-400">Variables</h2>
          {variables.length > 0 && (
            <button
              onClick={handleClear}
              className="text-xs text-zinc-500 hover:text-zinc-300 transition-colors"
            >
              Clear All
            </button>
          )}
        </div>

        {variables.length === 0 ? (
          <div className="flex-1 flex items-center justify-center p-8">
            <div className="text-center text-zinc-600">
              <div className="text-4xl mb-3">{ }</div>
              <p className="text-sm">No variables detected</p>
              <p className="text-xs mt-1">
                Add {'{VARIABLE_NAME}'} to your template
              </p>
            </div>
          </div>
        ) : (
          <div className="flex-1 overflow-auto p-4 space-y-4">
            {variables.map((variable) => (
              <div key={variable}>
                <label className="block text-sm font-medium text-zinc-300 mb-1.5">
                  <span className="text-blue-400">{`{${variable}}`}</span>
                </label>
                <input
                  type="text"
                  value={values[variable] || ''}
                  onChange={(e) => handleValueChange(variable, e.target.value)}
                  placeholder={`Enter ${variable.toLowerCase().replace(/_/g, ' ')}...`}
                  className="w-full bg-zinc-900 border border-zinc-700 rounded-md px-3 py-2 text-zinc-100 placeholder-zinc-600 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
            ))}
          </div>
        )}

        {/* Quick Actions */}
        {variables.length > 0 && (
          <div className="p-4 border-t border-zinc-800 space-y-2">
            <button
              onClick={handleCopy}
              disabled={!output.trim()}
              className={`w-full px-4 py-3 text-sm font-medium rounded-lg transition-all ${
                copied
                  ? 'bg-green-600 text-white'
                  : 'bg-blue-600 hover:bg-blue-500 text-white disabled:bg-zinc-700 disabled:text-zinc-500'
              }`}
            >
              {copied ? '✓ Copied to Clipboard!' : 'Copy Populated Template'}
            </button>
            {unfilledCount > 0 && (
              <p className="text-xs text-center text-amber-500">
                {unfilledCount} variable{unfilledCount !== 1 ? 's' : ''} still unfilled
              </p>
            )}
          </div>
        )}
      </div>
    </main>
  )
}

// ============================================================================
// Bulk Mode Component
// ============================================================================

interface CSVRow extends Record<string, string> {}

function BulkMode({ template, setTemplate }: { template: string, setTemplate: (t: string) => void }) {
  const [csvData, setCsvData] = useState<{ headers: string[], rows: CSVRow[] } | null>(null)
  const [processedRows, setProcessedRows] = useState<CSVRow[] | null>(null)
  const [dragOver, setDragOver] = useState(false)
  const [fileName, setFileName] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Load template from storage on mount
  useEffect(() => {
    const stored = loadBulkFromStorage()
    if (stored && !template) {
      setTemplate(stored.template)
    }
  }, [])

  // Save template to storage
  useEffect(() => {
    if (template) {
      saveBulkToStorage({ template })
    }
  }, [template])

  // Extract variables from current template
  const variables = useMemo(() => extractVariables(template), [template])

  // Check which CSV columns match template variables
  const columnMapping = useMemo(() => {
    if (!csvData) return { matched: [], unmatched: [], missing: [] }

    const csvCols = new Set(csvData.headers.map(h => h.toUpperCase()))
    const matched = variables.filter(v => csvCols.has(v))
    const unmatched = csvData.headers.filter(h => !variables.includes(h.toUpperCase()))
    const missing = variables.filter(v => !csvCols.has(v))

    return { matched, unmatched, missing }
  }, [csvData, variables])

  // Handle file upload
  const handleFileUpload = useCallback((file: File) => {
    setFileName(file.name)
    const reader = new FileReader()
    reader.onload = (e) => {
      const text = e.target?.result as string
      const parsed = parseCSV(text)
      // Normalize headers to uppercase for matching
      const normalizedHeaders = parsed.headers.map(h => h.toUpperCase())
      const normalizedRows = parsed.rows.map(row => {
        const newRow: CSVRow = {}
        parsed.headers.forEach((h, i) => {
          newRow[normalizedHeaders[i]] = row[h]
        })
        return newRow
      })
      setCsvData({ headers: normalizedHeaders, rows: normalizedRows })
      setProcessedRows(null)
    }
    reader.readAsText(file)
  }, [])

  // Handle drag and drop
  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setDragOver(false)
    const file = e.dataTransfer.files[0]
    if (file && (file.name.endsWith('.csv') || file.type === 'text/csv')) {
      handleFileUpload(file)
    }
  }, [handleFileUpload])

  // Handle file input change
  const handleFileChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      handleFileUpload(file)
    }
  }, [handleFileUpload])

  // Process all rows
  const handleProcess = useCallback(() => {
    if (!csvData || !template) return

    const processed = csvData.rows.map(row => {
      const populated = populateTemplate(template, row)
      return { ...row, POPULATED_TEMPLATE: populated }
    })

    setProcessedRows(processed)
  }, [csvData, template])

  // Download processed CSV
  const handleDownload = useCallback(() => {
    if (!processedRows || !csvData) return

    const headers = [...csvData.headers, 'POPULATED_TEMPLATE']
    const csv = generateCSV(headers, processedRows)

    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = fileName ? `processed_${fileName}` : 'processed_output.csv'
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }, [processedRows, csvData, fileName])

  // Clear CSV data
  const handleClearCSV = useCallback(() => {
    setCsvData(null)
    setProcessedRows(null)
    setFileName(null)
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }, [])

  return (
    <main className="flex-1 flex">
      {/* Template Editor - 1/2 width */}
      <div className="w-1/2 flex flex-col border-r border-zinc-800">
        <div className="flex-1 flex flex-col p-4">
          <label className="text-sm font-medium text-zinc-400 mb-2 flex items-center gap-2">
            <span>Template</span>
            <span className="text-xs text-zinc-600">
              Use {'{VAR}'} or {'{{VAR}}'} for variables
            </span>
          </label>
          <textarea
            value={template}
            onChange={(e) => setTemplate(e.target.value)}
            placeholder="Paste your markdown template here..."
            className="flex-1 w-full bg-zinc-900 border border-zinc-800 rounded-lg p-4 text-zinc-100 placeholder-zinc-600 resize-none focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            spellCheck={false}
          />
        </div>

        {/* Variables detected */}
        {variables.length > 0 && (
          <div className="p-4 border-t border-zinc-800 bg-zinc-900/50">
            <div className="text-sm text-zinc-400 mb-2">
              Variables detected ({variables.length}):
            </div>
            <div className="flex flex-wrap gap-2">
              {variables.map(v => (
                <span
                  key={v}
                  className={`px-2 py-1 text-xs rounded ${
                    columnMapping.matched.includes(v)
                      ? 'bg-green-900/50 text-green-400 border border-green-700'
                      : columnMapping.missing.includes(v)
                      ? 'bg-amber-900/50 text-amber-400 border border-amber-700'
                      : 'bg-zinc-800 text-zinc-400'
                  }`}
                >
                  {`{${v}}`}
                </span>
              ))}
            </div>
            {columnMapping.missing.length > 0 && csvData && (
              <p className="text-xs text-amber-500 mt-2">
                {columnMapping.missing.length} variable{columnMapping.missing.length !== 1 ? 's' : ''} not found in CSV
              </p>
            )}
          </div>
        )}
      </div>

      {/* CSV Panel - 1/2 width */}
      <div className="w-1/2 flex flex-col bg-zinc-900/30">
        {/* CSV Upload Area */}
        <div className="p-4 border-b border-zinc-800">
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-sm font-medium text-zinc-400">CSV Data</h2>
            {csvData && (
              <button
                onClick={handleClearCSV}
                className="text-xs text-zinc-500 hover:text-zinc-300 transition-colors"
              >
                Clear CSV
              </button>
            )}
          </div>

          {!csvData ? (
            <div
              onDragOver={(e) => { e.preventDefault(); setDragOver(true) }}
              onDragLeave={() => setDragOver(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-colors ${
                dragOver
                  ? 'border-blue-500 bg-blue-500/10'
                  : 'border-zinc-700 hover:border-zinc-600'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,text/csv"
                onChange={handleFileChange}
                className="hidden"
              />
              <div className="text-3xl mb-2">📄</div>
              <p className="text-sm text-zinc-400">
                Drop CSV file here or click to upload
              </p>
              <p className="text-xs text-zinc-600 mt-1">
                Column headers should match variable names (case-insensitive)
              </p>
            </div>
          ) : (
            <div className="bg-zinc-900 rounded-lg p-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-green-400">✓</span>
                  <span className="text-sm text-zinc-300">{fileName}</span>
                </div>
                <span className="text-xs text-zinc-500">
                  {csvData.rows.length} row{csvData.rows.length !== 1 ? 's' : ''}
                </span>
              </div>
              <div className="mt-2 flex flex-wrap gap-1">
                {csvData.headers.map(h => (
                  <span
                    key={h}
                    className={`px-2 py-0.5 text-xs rounded ${
                      variables.includes(h)
                        ? 'bg-green-900/50 text-green-400'
                        : 'bg-zinc-800 text-zinc-500'
                    }`}
                  >
                    {h}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Data Preview */}
        {csvData && (
          <div className="flex-1 overflow-auto p-4">
            <div className="text-sm font-medium text-zinc-400 mb-2">Preview</div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-zinc-800">
                    <th className="text-left p-2 text-zinc-500">#</th>
                    {csvData.headers.slice(0, 4).map(h => (
                      <th key={h} className="text-left p-2 text-zinc-400 max-w-[150px] truncate">
                        {h}
                      </th>
                    ))}
                    {csvData.headers.length > 4 && (
                      <th className="text-left p-2 text-zinc-600">+{csvData.headers.length - 4} more</th>
                    )}
                    {processedRows && (
                      <th className="text-left p-2 text-green-400">OUTPUT</th>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {(processedRows || csvData.rows).slice(0, 10).map((row, i) => (
                    <tr key={i} className="border-b border-zinc-800/50">
                      <td className="p-2 text-zinc-600">{i + 1}</td>
                      {csvData.headers.slice(0, 4).map(h => (
                        <td key={h} className="p-2 text-zinc-300 max-w-[150px] truncate">
                          {row[h]}
                        </td>
                      ))}
                      {csvData.headers.length > 4 && (
                        <td className="p-2 text-zinc-600">...</td>
                      )}
                      {processedRows && (
                        <td className="p-2 text-green-400 max-w-[200px]">
                          <div className="truncate" title={row.POPULATED_TEMPLATE}>
                            {row.POPULATED_TEMPLATE?.slice(0, 50)}...
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
              {csvData.rows.length > 10 && (
                <p className="text-xs text-zinc-600 mt-2 text-center">
                  Showing 10 of {csvData.rows.length} rows
                </p>
              )}
            </div>
          </div>
        )}

        {/* Actions */}
        {csvData && (
          <div className="p-4 border-t border-zinc-800 space-y-2">
            {!processedRows ? (
              <button
                onClick={handleProcess}
                disabled={!template.trim() || columnMapping.matched.length === 0}
                className="w-full px-4 py-3 text-sm font-medium rounded-lg bg-blue-600 hover:bg-blue-500 text-white disabled:bg-zinc-700 disabled:text-zinc-500 transition-colors"
              >
                Process {csvData.rows.length} Row{csvData.rows.length !== 1 ? 's' : ''}
              </button>
            ) : (
              <>
                <button
                  onClick={handleDownload}
                  className="w-full px-4 py-3 text-sm font-medium rounded-lg bg-green-600 hover:bg-green-500 text-white transition-colors"
                >
                  Download Processed CSV
                </button>
                <button
                  onClick={() => setProcessedRows(null)}
                  className="w-full px-4 py-2 text-sm text-zinc-400 hover:text-zinc-300 transition-colors"
                >
                  Reset & Modify
                </button>
              </>
            )}
            {columnMapping.matched.length === 0 && variables.length > 0 && (
              <p className="text-xs text-center text-amber-500">
                No CSV columns match template variables
              </p>
            )}
          </div>
        )}

        {/* Empty state when no CSV */}
        {!csvData && (
          <div className="flex-1 flex items-center justify-center p-8">
            <div className="text-center text-zinc-600">
              <p className="text-sm">Upload a CSV to get started</p>
              <p className="text-xs mt-2 max-w-[250px]">
                Each row will generate a populated template.
                Column headers should match your {'{VARIABLE}'} names.
              </p>
            </div>
          </div>
        )}
      </div>
    </main>
  )
}

// ============================================================================
// Main App Component
// ============================================================================

type Mode = 'single' | 'bulk'

function App() {
  const [mode, setMode] = useState<Mode>('single')
  const [template, setTemplate] = useState('')

  return (
    <div className="min-h-screen flex flex-col">
      {/* Header */}
      <header className="bg-zinc-900 border-b border-zinc-800 px-6 py-4">
        <div className="max-w-[1800px] mx-auto flex items-center justify-between">
          <div>
            <h1 className="text-xl font-semibold text-zinc-100">Template Filler</h1>
            <p className="text-sm text-zinc-500">
              {mode === 'single'
                ? 'Paste template, fill variables, copy output'
                : 'Process multiple items from CSV'
              }
            </p>
          </div>

          {/* Mode Toggle */}
          <div className="flex items-center gap-1 bg-zinc-800 rounded-lg p-1">
            <button
              onClick={() => setMode('single')}
              className={`px-4 py-1.5 text-sm rounded-md transition-colors ${
                mode === 'single'
                  ? 'bg-zinc-700 text-white'
                  : 'text-zinc-400 hover:text-zinc-300'
              }`}
            >
              Single
            </button>
            <button
              onClick={() => setMode('bulk')}
              className={`px-4 py-1.5 text-sm rounded-md transition-colors ${
                mode === 'bulk'
                  ? 'bg-zinc-700 text-white'
                  : 'text-zinc-400 hover:text-zinc-300'
              }`}
            >
              Bulk (CSV)
            </button>
          </div>
        </div>
      </header>

      {/* Mode Content */}
      {mode === 'single' ? (
        <SingleMode template={template} setTemplate={setTemplate} />
      ) : (
        <BulkMode template={template} setTemplate={setTemplate} />
      )}
    </div>
  )
}

export default App
