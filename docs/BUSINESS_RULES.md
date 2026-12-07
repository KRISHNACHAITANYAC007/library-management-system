# Library business rules

- Standard approved loan: 10 elapsed 24-hour days.
- Overdue: an issued loan whose due timestamp is earlier than now.
- Fine: INR 10 per started 24-hour period after the due timestamp, including partial days. No fine at or before the due timestamp. This follows the former return policy, replacing conflicting staff/member rates. API views compute live fines without database writes; returns settle the fine atomically. Previously returned records retain historical amounts.
- Due soon: issued loans due from now through the next 72 hours, inclusive.
- Stock: nonnegative integer copies, reconciled against active loans in a transaction.
- Existing roles and approval rules remain in effect.
- Offline full settlement of finalized positive fines only; no gateway, refunds, partial payments or fine-based borrowing bans. Cash or externally verified UPI with unique 12-digit reference. Librarian records receipt, amount, time and actor atomically with notification. Original fine remains unchanged. Accruing fines are not payable until return. Legacy finalized fines have no payment record and are shown unpaid until reconciled; no past payments are inferred. Inactive members can settle at the counter.
- API errors have statusCode, success, data, message and errors; internal error details are not sent to clients.

- Processed requests leave pending-only queues but persist as terminal history with decision metadata; notifications communicate decisions.
- Legacy direct self-issue/return remains librarian-only; the staff counter workflow additionally supports selected active student/faculty accounts.

- Password recovery (isolated CI verified): 20-minute single-use links, one new link per account per minute, existing sessions revoked on reset. SMTP delivery is opt-in; no production email has been verified.

- Profile metadata editing: authenticated users may change their own name/username; administrators may edit non-admin profiles. Other admin accounts, email, roles, credentials and account status are not editable through these endpoints. Last editor/time retained; no full profile audit log. Deactivation is a separate controlled workflow.

- Reversible account status: administrators can deactivate/reactivate non-admin users only. Active loans and pending requests must be resolved first; returned history is preserved. Status changes revoke sessions and recovery credentials; inactive accounts cannot sign in or obtain reset links. Legacy accounts default to active. No fine-based restriction is introduced.

- Request history: pending requests transition once to approved, rejected or cancelled. Decision time and actor retained, with original book title for new requests. Staff approval/rejection and circulation/notification commit atomically; cancellation is owner-only. Terminal history does not prevent new valid requests or book archival. Previously deleted requests cannot be recovered; existing records without decision metadata show unknown values.

- Counter circulation: librarians can directly issue to active student/faculty members for 10 days and return the selected member's active loan. Matching pending issue/return is approved, linked to the loan and notified in the same transaction. No duplicate loan or notification; no synthetic requests. Staff actor/source retained on new loans and returns. Historical attribution may be absent; staff removal protects actor references.

- Renewal: active student/faculty may request one approved renewal per loan, extending its existing due date by 10 days. Overdue loans are ineligible at submission and approval. Pending return/renewal requests are mutually exclusive; physical return cancels pending renewal atomically. Rejected/cancelled requests do not use the allowance. Renewal does not change inventory. History retains original and extended due dates and librarian attribution.
