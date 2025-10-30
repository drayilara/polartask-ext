# Workspace Invite Security Testing Checklist

## Overview
This checklist covers all security fixes implemented for the workspace invite system. Test each scenario to ensure proper validation and error handling.

---

## Test Environment Setup

### Prerequisites
- [ ] Two browser profiles (or incognito windows) for testing with different users
- [ ] At least 2 test email addresses
- [ ] Access to workspace with different user roles (owner, admin, member)

### Test Accounts Needed
- [ ] **User A**: Workspace Owner
- [ ] **User B**: Workspace Admin
- [ ] **User C**: Workspace Member (regular member, not admin)
- [ ] **User D**: Not a workspace member (for invite acceptance testing)

---

## Security Fix #1: Permission Check - Only Admins/Owners Can Invite

### Test 1.1: Owner Can Invite
**Steps:**
1. Log in as User A (workspace owner)
2. Click "Invite Member" button
3. Add a valid email address
4. Click "Send Invite"

**Expected Result:**
- ✅ Invite modal opens successfully
- ✅ Invite is created and email sent
- ✅ Success toast appears

---

### Test 1.2: Admin Can Invite
**Steps:**
1. Log in as User B (workspace admin)
2. Click "Invite Member" button
3. Add a valid email address
4. Click "Send Invite"

**Expected Result:**
- ✅ Invite modal opens successfully
- ✅ Invite is created and email sent
- ✅ Success toast appears

---

### Test 1.3: Member Cannot Invite (UI Prevention)
**Steps:**
1. Log in as User C (regular member)
2. Try to access the invite functionality

**Expected Result:**
- ✅ "Invite Member" button should NOT be visible in settings
- ✅ If modal is somehow accessed, permission toast appears immediately
- ✅ Toast message: "Only workspace owners and admins can invite members"
- ✅ Modal closes automatically

---

### Test 1.4: Member Cannot Invite (Backend Validation)
**Steps:**
1. Open browser console as User C (regular member)
2. Manually call the invite function (if accessible)

**Expected Result:**
- ✅ Backend validation rejects the request
- ✅ Error message: "Only workspace owners and admins can invite members"
- ✅ No invite document created in Firestore
- ✅ No email sent

---

## Security Fix #2: Prevent Inviting Existing Members

### Test 2.1: Cannot Invite Current Member
**Steps:**
1. Log in as User A (owner)
2. Open "Invite Member" modal
3. Enter User B's email address (who is already a member)
4. Click "Send Invite"

**Expected Result:**
- ✅ Invite creation fails
- ✅ Error displays in the invite results: "This user is already a member of the workspace"
- ✅ No invite document created
- ✅ No email sent

---

### Test 2.2: Cannot Invite Multiple Existing Members
**Steps:**
1. Log in as User A (owner)
2. Open "Invite Member" modal
3. Enter multiple emails, including at least one existing member
4. Click "Send Invite"

**Expected Result:**
- ✅ Valid invites are sent successfully
- ✅ Existing member email shows error: "This user is already a member of the workspace"
- ✅ Partial success message appears
- ✅ Failed invites section lists the existing member with error

---

## Security Fix #3: Prevent Self-Invite

### Test 3.1: Cannot Invite Own Email
**Steps:**
1. Log in as User A (owner)
2. Open "Invite Member" modal
3. Enter User A's own email address
4. Click "Send Invite"

**Expected Result:**
- ✅ Invite creation fails
- ✅ Error displays: "You cannot invite yourself"
- ✅ No invite document created
- ✅ No email sent

---

### Test 3.2: Cannot Invite Own Email Among Others
**Steps:**
1. Log in as User A (owner)
2. Open "Invite Member" modal
3. Enter multiple emails including User A's own email
4. Click "Send Invite"

**Expected Result:**
- ✅ Valid invites are sent successfully
- ✅ Self-invite shows error: "You cannot invite yourself"
- ✅ Partial success message appears

---

## Security Fix #4: Prevent Duplicate Invites

### Test 4.1: Cannot Send Duplicate While Invite Active
**Steps:**
1. Log in as User A (owner)
2. Send invite to User D (new email)
3. Wait for success confirmation
4. Try to send another invite to the same User D email immediately

**Expected Result:**
- ✅ Second invite fails
- ✅ Error message: "An active invite already exists for this email"
- ✅ No duplicate invite document created
- ✅ No second email sent

---

### Test 4.2: Can Resend After Invite Expires
**Steps:**
1. Find an expired invite in Firestore (or modify expiresAt to past date)
2. Try to send new invite to the same email

**Expected Result:**
- ✅ Old expired invite is automatically deleted
- ✅ New invite is created successfully
- ✅ New email is sent
- ✅ Success toast appears

**Note:** To test this quickly, you can manually modify the `expiresAt` field in Firestore for an existing invite to a past date.

---

### Test 4.3: Multiple Users Cannot Send Duplicate Invites
**Steps:**
1. User A (owner) sends invite to User D
2. User B (admin) tries to send invite to same User D

**Expected Result:**
- ✅ Second invite from User B fails
- ✅ Error message: "An active invite already exists for this email"

---

## Security Fix #5: Validate Inviter Membership

### Test 5.1: Member Must Be in Workspace to Invite
**Steps:**
1. Have User A remove themselves from workspace (if possible) or test with a non-member account
2. Try to send invites

**Expected Result:**
- ✅ Validation error: "You are not a member of this workspace"
- ✅ No invite created

**Note:** This is a backend safeguard. In normal UI flow, users shouldn't reach this state.

---

## Edge Cases & Integration Testing

### Test 6.1: Email Format Validation
**Steps:**
1. Try to invite with invalid email formats:
   - Missing @ symbol: `testemail.com`
   - Missing domain: `test@`
   - Just text: `invalid`

**Expected Result:**
- ✅ Invalid emails appear as red chips
- ✅ Cannot send until all emails are valid
- ✅ Helpful UI feedback

---

### Test 6.2: Mixed Valid and Invalid Scenarios
**Steps:**
1. Enter multiple emails in one batch:
   - Valid new email
   - Existing member email
   - Self email
   - Already invited email
   - Invalid format

**Expected Result:**
- ✅ Only valid new email succeeds
- ✅ Each failure shows specific error message
- ✅ UI clearly shows which succeeded and which failed
- ✅ Partial success toast or informational state

---

### Test 6.3: Invite Acceptance Still Works
**Steps:**
1. Send valid invite to User D
2. User D clicks invite link in email
3. User D accepts invite

**Expected Result:**
- ✅ User D is added to workspace
- ✅ User D gets assigned to first available project
- ✅ User D can see workspace data
- ✅ Invite document is deleted after acceptance

---

### Test 6.4: Cannot Accept Invite Twice
**Steps:**
1. Send invite to User D
2. User D accepts invite (joins workspace)
3. User D tries to accept same invite link again

**Expected Result:**
- ✅ Second acceptance attempt is rejected
- ✅ Message: "Already a member" or similar
- ✅ No duplicate membership created

---

### Test 6.5: Role Selection Works Correctly
**Steps:**
1. Send invite with role = "admin"
2. Verify invite document has correct role
3. Accept invite
4. Verify user is added with admin role

**Expected Result:**
- ✅ Invite created with role: "admin"
- ✅ New member has admin privileges
- ✅ New admin can invite others

---

### Test 6.6: Batch Invite Performance
**Steps:**
1. Invite 10 valid emails at once
2. Monitor for errors or timeouts

**Expected Result:**
- ✅ All 10 invites process successfully
- ✅ All 10 emails sent
- ✅ UI updates with results
- ✅ No timeout errors

---

## Error Handling & UX Testing

### Test 7.1: Toast Notifications Display Correctly
**Steps:**
1. Trigger each validation error
2. Observe toast notifications

**Expected Result:**
- ✅ Permission denied: Toast appears with clear message
- ✅ Already a member: Shows in failed invites list
- ✅ Self-invite: Shows in failed invites list
- ✅ Duplicate invite: Shows in failed invites list
- ✅ All toasts auto-dismiss after 5 seconds
- ✅ Toasts are readable and user-friendly

---

### Test 7.2: No Browser Alerts (All Toasts)
**Steps:**
1. Perform all test scenarios
2. Verify no browser alert() dialogs appear

**Expected Result:**
- ✅ Zero browser alert() dialogs
- ✅ All errors shown via toast notifications
- ✅ Better UX than before

---

### Test 7.3: Loading States
**Steps:**
1. Send invite
2. Observe loading indicators

**Expected Result:**
- ✅ Button shows loading state during send
- ✅ Cannot send duplicate while processing
- ✅ Loading indicator disappears after completion

---

## Regression Testing

### Test 8.1: Existing Functionality Still Works
**Steps:**
1. Verify all previous invite functionality works:
   - Copy invite link
   - Cancel invite before acceptance
   - View pending invites
   - Email delivery

**Expected Result:**
- ✅ All existing features work as before
- ✅ No broken functionality
- ✅ Invite links still work

---

### Test 8.2: Settings UI Still Accessible
**Steps:**
1. Navigate to Settings > Workspace
2. Verify all workspace settings work

**Expected Result:**
- ✅ Settings modal opens
- ✅ Workspace name can be edited
- ✅ Members list displays
- ✅ Pending invites shown
- ✅ All actions work correctly

---

## Known Limitations (Not Fixed in This Update)

### Rate Limiting (Not Implemented)
- ⚠️ Users can still send unlimited invites per day
- ⚠️ No spam prevention beyond duplicate check
- **Future work:** Add 20 invites/day limit per user

### API Authentication (Not Fixed)
- ⚠️ Backend API still has no authentication (per api-security.txt)
- ⚠️ Anyone with API URL can call invite endpoint
- **Future work:** Re-enable authentication per api-security.txt

---

## Test Completion Summary

### Critical Tests (Must Pass)
- [ ] Test 1.1: Owner can invite
- [ ] Test 1.2: Admin can invite
- [ ] Test 1.3: Member cannot invite (UI)
- [ ] Test 2.1: Cannot invite existing member
- [ ] Test 3.1: Cannot self-invite
- [ ] Test 4.1: Cannot send duplicate active invite
- [ ] Test 6.3: Invite acceptance works

### Important Tests (Should Pass)
- [ ] Test 2.2: Multiple existing members handled
- [ ] Test 3.2: Self-invite among batch
- [ ] Test 4.2: Can resend after expiry
- [ ] Test 6.2: Mixed valid/invalid batch
- [ ] Test 7.1: Toast notifications work
- [ ] Test 7.2: No browser alerts

### Nice-to-Have Tests (Optional)
- [ ] Test 6.1: Email format validation
- [ ] Test 6.5: Role selection works
- [ ] Test 6.6: Batch performance
- [ ] Test 8.1: Regression tests

---

## Bug Reporting Template

If you find any issues during testing, report them using this template:

**Test Case:** [e.g., Test 2.1]
**Expected Behavior:** [What should happen]
**Actual Behavior:** [What actually happened]
**Steps to Reproduce:**
1.
2.
3.

**Screenshots/Logs:** [If applicable]
**Browser/Environment:** [Chrome version, OS, etc.]

---

## Notes for Testers

1. **Test in both Chrome and other browsers** if possible
2. **Check browser console** for any errors during testing
3. **Verify Firestore data** after each test (no orphaned documents)
4. **Test with real email addresses** to verify email delivery
5. **Document any unexpected behavior** even if tests pass

---

## Post-Testing Cleanup

After completing all tests:
- [ ] Delete all test invite documents from Firestore
- [ ] Remove test users from workspace if needed
- [ ] Clear any test data
- [ ] Document any issues found
- [ ] Update this checklist with new test cases if needed
