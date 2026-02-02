/**
 * Founder Follow-Up Automation Dashboard
 *
 * Main UI for scanning Gmail, analyzing context, drafting follow-ups, and sending emails.
 * Uses real agent response structures from test data.
 */

import { useState } from 'react'
import { callAIAgent } from '@/utils/aiAgent'
import type { NormalizedAgentResponse } from '@/utils/aiAgent'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
import { Textarea } from '@/components/ui/textarea'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Separator } from '@/components/ui/separator'
import {
  RefreshCw,
  Loader2,
  ChevronDown,
  ChevronUp,
  Send,
  Edit2,
  X,
  Mail,
  Clock,
  CheckCircle,
  AlertCircle
} from 'lucide-react'

// =============================================================================
// Agent IDs (from workflow.json)
// =============================================================================

const FOLLOW_UP_COORDINATOR_ID = '6980c1b2066158e77fdea9a4'
const EMAIL_SCANNER_ID = '6980c161d36f070193f6225d'
const CONTEXT_ANALYZER_ID = '6980c178066158e77fdea985'
const EMAIL_DRAFTER_ID = '6980c195066158e77fdea994'
const EMAIL_SENDER_ID = '6980c1d5d36f070193f622a0'

// =============================================================================
// TypeScript Interfaces (from ACTUAL test responses)
// =============================================================================

interface FollowUpItem {
  thread_id: string
  founder_name: string
  company: string
  ask_type: 'meeting' | 'data' | 'introduction' | 'feedback' | 'other'
  ask_details: string
  days_pending: number
  urgency: 'high' | 'medium' | 'low'
  subject_line: string
  email_body: string
  original_email_snippet: string
}

interface CoordinatorResult {
  follow_up_queue: FollowUpItem[]
  total_pending: number
  high_priority_count: number
  workflow_summary: string
}

interface SenderResult {
  thread_id: string
  recipient: string
  subject: string
  sent_at: string
  delivery_status: 'sent' | 'failed'
  message_id: string
  error_message?: string
}

// =============================================================================
// UI State Types
// =============================================================================

interface UIFollowUpItem extends FollowUpItem {
  id: string
  isExpanded: boolean
  isEditing: boolean
  editedBody: string
  isSending: boolean
  sendStatus?: 'success' | 'error'
  sendMessage?: string
}

// =============================================================================
// Helper Components
// =============================================================================

function AskTypeBadge({ type }: { type: string }) {
  const variants: Record<string, { color: string; label: string }> = {
    meeting: { color: 'bg-blue-100 text-blue-800 border-blue-300', label: 'Meeting Request' },
    data: { color: 'bg-green-100 text-green-800 border-green-300', label: 'Data Request' },
    introduction: { color: 'bg-purple-100 text-purple-800 border-purple-300', label: 'Introduction' },
    feedback: { color: 'bg-amber-100 text-amber-800 border-amber-300', label: 'Feedback' },
    other: { color: 'bg-gray-100 text-gray-800 border-gray-300', label: 'Other' }
  }

  const variant = variants[type] || variants.other

  return (
    <Badge className={`${variant.color} border`}>
      {variant.label}
    </Badge>
  )
}

function UrgencyBadge({ urgency }: { urgency: string }) {
  const colors: Record<string, string> = {
    high: 'bg-red-100 text-red-800 border-red-300',
    medium: 'bg-yellow-100 text-yellow-800 border-yellow-300',
    low: 'bg-gray-100 text-gray-800 border-gray-300'
  }

  return (
    <Badge className={`${colors[urgency] || colors.low} border text-xs`}>
      {urgency}
    </Badge>
  )
}

// =============================================================================
// Main Component
// =============================================================================

export default function Home() {
  // State
  const [isScanning, setIsScanning] = useState(false)
  const [followUps, setFollowUps] = useState<UIFollowUpItem[]>([])
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [lastScanTime, setLastScanTime] = useState<string | null>(null)
  const [sentThisWeek, setSentThisWeek] = useState(0)
  const [alertMessage, setAlertMessage] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)

  // =============================================================================
  // Actions
  // =============================================================================

  const handleScan = async () => {
    setIsScanning(true)
    setAlertMessage(null)

    try {
      const result = await callAIAgent(
        'Scan my Gmail for founders who haven\'t replied in the last 7 days and create follow-up drafts for each one',
        FOLLOW_UP_COORDINATOR_ID
      )

      if (result.success && result.response.status === 'success') {
        const data = result.response.result as CoordinatorResult

        // Transform to UI items
        const items: UIFollowUpItem[] = data.follow_up_queue.map((item, idx) => ({
          ...item,
          id: item.thread_id || `item-${idx}`,
          isExpanded: false,
          isEditing: false,
          editedBody: item.email_body,
          isSending: false
        }))

        setFollowUps(items)
        setLastScanTime(new Date().toISOString())
        setAlertMessage({
          type: 'success',
          text: `Found ${data.total_pending} pending follow-up${data.total_pending !== 1 ? 's' : ''}`
        })
      } else {
        // Handle empty result or error
        const data = result.response.result as CoordinatorResult
        setFollowUps([])
        setAlertMessage({
          type: 'info',
          text: data.workflow_summary || 'No pending follow-ups found'
        })
      }
    } catch (error) {
      setAlertMessage({
        type: 'error',
        text: error instanceof Error ? error.message : 'Failed to scan emails'
      })
    } finally {
      setIsScanning(false)
    }
  }

  const toggleExpand = (id: string) => {
    setFollowUps(prev => prev.map(item =>
      item.id === id ? { ...item, isExpanded: !item.isExpanded } : item
    ))
  }

  const startEditing = (id: string) => {
    setEditingId(id)
  }

  const cancelEditing = () => {
    setEditingId(null)
    // Reset edited body to original
    setFollowUps(prev => prev.map(item =>
      item.id === editingId ? { ...item, editedBody: item.email_body } : item
    ))
  }

  const saveEdit = () => {
    setEditingId(null)
    setAlertMessage({ type: 'success', text: 'Draft updated' })
  }

  const updateEditedBody = (id: string, value: string) => {
    setFollowUps(prev => prev.map(item =>
      item.id === id ? { ...item, editedBody: value } : item
    ))
  }

  const toggleSelect = (id: string) => {
    setSelectedIds(prev => {
      const newSet = new Set(prev)
      if (newSet.has(id)) {
        newSet.delete(id)
      } else {
        newSet.add(id)
      }
      return newSet
    })
  }

  const toggleSelectAll = () => {
    if (selectedIds.size === followUps.length) {
      setSelectedIds(new Set())
    } else {
      setSelectedIds(new Set(followUps.map(item => item.id)))
    }
  }

  const sendSingle = async (id: string) => {
    const item = followUps.find(f => f.id === id)
    if (!item) return

    setFollowUps(prev => prev.map(f =>
      f.id === id ? { ...f, isSending: true } : f
    ))

    try {
      const result = await callAIAgent(
        `Send this follow-up email to thread ID ${item.thread_id}: "${item.editedBody}"`,
        EMAIL_SENDER_ID
      )

      if (result.success && result.response.status === 'success') {
        const senderData = result.response.result as SenderResult

        if (senderData.delivery_status === 'sent') {
          setFollowUps(prev => prev.map(f =>
            f.id === id ? {
              ...f,
              isSending: false,
              sendStatus: 'success',
              sendMessage: 'Sent successfully'
            } : f
          ))
          setSentThisWeek(prev => prev + 1)
          setAlertMessage({ type: 'success', text: `Email sent to ${item.founder_name}` })
        } else {
          throw new Error(senderData.error_message || 'Send failed')
        }
      } else {
        throw new Error(result.response.message || 'Send failed')
      }
    } catch (error) {
      setFollowUps(prev => prev.map(f =>
        f.id === id ? {
          ...f,
          isSending: false,
          sendStatus: 'error',
          sendMessage: error instanceof Error ? error.message : 'Send failed'
        } : f
      ))
      setAlertMessage({
        type: 'error',
        text: error instanceof Error ? error.message : 'Failed to send email'
      })
    }
  }

  const sendSelected = async () => {
    const selectedItems = followUps.filter(f => selectedIds.has(f.id))

    for (const item of selectedItems) {
      await sendSingle(item.id)
    }

    setSelectedIds(new Set())
  }

  // =============================================================================
  // Computed Values
  // =============================================================================

  const pendingCount = followUps.length
  const highPriorityCount = followUps.filter(f => f.urgency === 'high').length
  const allSelected = followUps.length > 0 && selectedIds.size === followUps.length

  // =============================================================================
  // Render
  // =============================================================================

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#0f172a] via-[#1a365d] to-[#1e293b] p-6">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-white mb-2">
            Founder Follow-Up Automation
          </h1>
          <p className="text-gray-300">
            Automatically scan, analyze, and send follow-up emails to founders
          </p>
        </div>

        {/* Alert Messages */}
        {alertMessage && (
          <Alert
            className={`mb-6 ${
              alertMessage.type === 'success' ? 'bg-green-50 border-green-300 text-green-800' :
              alertMessage.type === 'error' ? 'bg-red-50 border-red-300 text-red-800' :
              'bg-blue-50 border-blue-300 text-blue-800'
            }`}
          >
            {alertMessage.type === 'success' && <CheckCircle className="h-4 w-4" />}
            {alertMessage.type === 'error' && <AlertCircle className="h-4 w-4" />}
            <AlertDescription>{alertMessage.text}</AlertDescription>
          </Alert>
        )}

        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
          <Card className="bg-white/95 border-amber-200">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600 flex items-center gap-2">
                <Mail className="h-4 w-4 text-amber-600" />
                Pending Follow-ups
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-[#1a365d]">{pendingCount}</div>
              {highPriorityCount > 0 && (
                <p className="text-xs text-red-600 mt-1">{highPriorityCount} high priority</p>
              )}
            </CardContent>
          </Card>

          <Card className="bg-white/95 border-amber-200">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600 flex items-center gap-2">
                <Clock className="h-4 w-4 text-amber-600" />
                Last Scanned
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-lg font-semibold text-[#1a365d]">
                {lastScanTime
                  ? new Date(lastScanTime).toLocaleString('en-US', {
                      month: 'short',
                      day: 'numeric',
                      hour: 'numeric',
                      minute: '2-digit'
                    })
                  : 'Never'
                }
              </div>
            </CardContent>
          </Card>

          <Card className="bg-white/95 border-amber-200">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600 flex items-center gap-2">
                <Send className="h-4 w-4 text-amber-600" />
                Sent This Week
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-[#1a365d]">{sentThisWeek}</div>
            </CardContent>
          </Card>
        </div>

        {/* Scan Button */}
        <div className="mb-6">
          <Button
            onClick={handleScan}
            disabled={isScanning}
            className="bg-amber-500 hover:bg-amber-600 text-white font-semibold px-6 py-2"
          >
            {isScanning ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Scanning Gmail...
              </>
            ) : (
              <>
                <RefreshCw className="mr-2 h-4 w-4" />
                Scan for Pending Follow-ups
              </>
            )}
          </Button>
        </div>

        {/* Bulk Actions Bar */}
        {selectedIds.size > 0 && (
          <div className="mb-4 p-4 bg-amber-50 border border-amber-200 rounded-lg flex items-center justify-between">
            <span className="text-sm font-medium text-[#1a365d]">
              {selectedIds.size} selected
            </span>
            <Button
              onClick={sendSelected}
              className="bg-[#1a365d] hover:bg-[#2d4a7c] text-white"
            >
              <Send className="mr-2 h-4 w-4" />
              Send Selected ({selectedIds.size})
            </Button>
          </div>
        )}

        {/* Follow-up Queue Table */}
        <Card className="bg-white/95">
          <CardHeader>
            <CardTitle className="text-xl text-[#1a365d]">Follow-up Queue</CardTitle>
          </CardHeader>
          <CardContent>
            {followUps.length === 0 ? (
              <div className="text-center py-12">
                <Mail className="h-12 w-12 text-gray-300 mx-auto mb-3" />
                <p className="text-gray-500 text-lg font-medium">No pending follow-ups found</p>
                <p className="text-gray-400 text-sm mt-1">Click "Scan for Pending Follow-ups" to check your Gmail</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-[50px]">
                        <Checkbox
                          checked={allSelected}
                          onCheckedChange={toggleSelectAll}
                        />
                      </TableHead>
                      <TableHead className="font-semibold text-[#1a365d]">Founder</TableHead>
                      <TableHead className="font-semibold text-[#1a365d]">Company</TableHead>
                      <TableHead className="font-semibold text-[#1a365d]">Ask Type</TableHead>
                      <TableHead className="font-semibold text-[#1a365d]">Days Pending</TableHead>
                      <TableHead className="font-semibold text-[#1a365d]">Draft Preview</TableHead>
                      <TableHead className="font-semibold text-[#1a365d]">Actions</TableHead>
                      <TableHead className="w-[50px]"></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {followUps.map((item) => (
                      <>
                        {/* Main Row */}
                        <TableRow key={item.id} className="hover:bg-gray-50">
                          <TableCell>
                            <Checkbox
                              checked={selectedIds.has(item.id)}
                              onCheckedChange={() => toggleSelect(item.id)}
                            />
                          </TableCell>
                          <TableCell className="font-medium">{item.founder_name}</TableCell>
                          <TableCell className="text-gray-600">{item.company}</TableCell>
                          <TableCell>
                            <AskTypeBadge type={item.ask_type} />
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <span className="font-semibold">{item.days_pending}</span>
                              <UrgencyBadge urgency={item.urgency} />
                            </div>
                          </TableCell>
                          <TableCell className="max-w-xs">
                            <p className="text-sm text-gray-600 truncate">
                              {item.editedBody.substring(0, 80)}...
                            </p>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => startEditing(item.id)}
                                className="text-amber-600 border-amber-300 hover:bg-amber-50"
                              >
                                <Edit2 className="h-3 w-3 mr-1" />
                                Edit
                              </Button>
                              <Button
                                size="sm"
                                onClick={() => sendSingle(item.id)}
                                disabled={item.isSending}
                                className="bg-[#1a365d] hover:bg-[#2d4a7c] text-white"
                              >
                                {item.isSending ? (
                                  <Loader2 className="h-3 w-3 animate-spin" />
                                ) : (
                                  <>
                                    <Send className="h-3 w-3 mr-1" />
                                    Send
                                  </>
                                )}
                              </Button>
                            </div>
                          </TableCell>
                          <TableCell>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => toggleExpand(item.id)}
                            >
                              {item.isExpanded ? (
                                <ChevronUp className="h-4 w-4" />
                              ) : (
                                <ChevronDown className="h-4 w-4" />
                              )}
                            </Button>
                          </TableCell>
                        </TableRow>

                        {/* Expanded Row */}
                        {item.isExpanded && (
                          <TableRow>
                            <TableCell colSpan={8} className="bg-gray-50 p-6">
                              <div className="space-y-4">
                                {/* Original Email */}
                                <div>
                                  <h4 className="font-semibold text-[#1a365d] mb-2">Original Email</h4>
                                  <div className="bg-white p-4 rounded border border-gray-200">
                                    <p className="text-sm font-medium text-gray-700 mb-1">
                                      Subject: {item.subject_line}
                                    </p>
                                    <Separator className="my-2" />
                                    <p className="text-sm text-gray-600 whitespace-pre-wrap">
                                      {item.original_email_snippet}
                                    </p>
                                  </div>
                                </div>

                                {/* Draft */}
                                <div>
                                  <h4 className="font-semibold text-[#1a365d] mb-2">Follow-up Draft</h4>
                                  <div className="bg-white p-4 rounded border border-gray-200">
                                    <p className="text-sm font-medium text-gray-700 mb-1">
                                      Re: {item.subject_line}
                                    </p>
                                    <Separator className="my-2" />
                                    <p className="text-sm text-gray-600 whitespace-pre-wrap">
                                      {item.editedBody}
                                    </p>
                                  </div>
                                </div>

                                {/* Ask Details */}
                                <div>
                                  <h4 className="font-semibold text-[#1a365d] mb-2">Ask Details</h4>
                                  <p className="text-sm text-gray-600">{item.ask_details}</p>
                                </div>

                                {/* Send Status */}
                                {item.sendStatus && (
                                  <Alert className={item.sendStatus === 'success'
                                    ? 'bg-green-50 border-green-300 text-green-800'
                                    : 'bg-red-50 border-red-300 text-red-800'
                                  }>
                                    <AlertDescription>{item.sendMessage}</AlertDescription>
                                  </Alert>
                                )}
                              </div>
                            </TableCell>
                          </TableRow>
                        )}
                      </>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Edit Draft Slide-out Panel */}
      {editingId && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-end z-50">
          <div className="bg-white w-full max-w-2xl h-full shadow-2xl flex flex-col">
            <div className="p-6 border-b border-gray-200 flex items-center justify-between">
              <h2 className="text-2xl font-bold text-[#1a365d]">Edit Draft</h2>
              <Button
                variant="ghost"
                size="sm"
                onClick={cancelEditing}
              >
                <X className="h-5 w-5" />
              </Button>
            </div>

            <ScrollArea className="flex-1 p-6">
              {followUps.find(f => f.id === editingId) && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      To: {followUps.find(f => f.id === editingId)?.founder_name}
                    </label>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Subject: Re: {followUps.find(f => f.id === editingId)?.subject_line}
                    </label>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Email Body
                    </label>
                    <Textarea
                      value={followUps.find(f => f.id === editingId)?.editedBody || ''}
                      onChange={(e) => updateEditedBody(editingId, e.target.value)}
                      rows={12}
                      className="w-full font-mono text-sm"
                    />
                  </div>
                </div>
              )}
            </ScrollArea>

            <div className="p-6 border-t border-gray-200 flex gap-3">
              <Button
                onClick={saveEdit}
                className="flex-1 bg-amber-500 hover:bg-amber-600 text-white"
              >
                Save Changes
              </Button>
              <Button
                onClick={cancelEditing}
                variant="outline"
                className="flex-1"
              >
                Cancel
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
