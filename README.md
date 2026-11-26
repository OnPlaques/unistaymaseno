# UniStay Connect

UNISTAY — SHORT BUILD PLAN (MASENO UNIVERSITY)

 Objective

Build a modern, mobile-first web platform for Maseno University students to find verified hostels, compare transparent costs, and match roommates safely.

 Scope

The platform is limited to Maseno University campuses only:

 Maseno Main Campus

 Kisumu Town Campus

 Odera Akang’o Campus (Yala)

All listings, roommates, and searches must be campus-filtered.

 Core Modules

 Hostel Listings

 Verified hostels only

 Live camera photo capture (no uploads)

 GPS-based location tagging

 Availability status (Available / Reserved / Booked)

 Transparent pricing (rent + deposit if exists)

 Campus assignment required

 Roommate Finder

 Profile-based matching system

 Users fill optional lifestyle + budget form

 System calculates compatibility score

 WhatsApp-based contact only

 Matches prioritized by campus + lifestyle fit

 Role System

 Students → browse & find roommates

 Landlords → create listings after verification

 Admin → approve listings, manage fraud, control platform

 Campus System

 Mandatory campus selection for all data

 Filtering applied across entire platform

 Default view = all Maseno campuses

 Trust & Safety

 ID + selfie verification for landlords

 Fraud detection for listings

 No fake or duplicate listings allowed

 Admin approval system for control

 Pricing Display Rule

Always show:

 Rent (monthly or semester)

 Deposit (only if exists)

 Total move-in cost clearly highlighted

 UI Style

 Modern, colorful SaaS design

 Clean cards and smooth navigation

 Mobile-first experience

 Fast and simple user flow

UNISTAY — FULL WEBSITE BUILD PROMPT (FINAL MASENO VERSION)
 PROJECT NAME:

UNISTAY

 CORE IDEA

Build a modern, colorful, mobile-first web platform exclusively for Maseno University students (Main Campus, Kisumu Town Campus, and Odera Akang’o Campus).

The platform helps students:

Find verified hostels
Avoid scams
Compare transparent costs
Find compatible roommates using smart matching
Contact via WhatsApp
Book hostels safely POSITIONING

“The safest, smartest, and most trusted way for Maseno University students to find housing and roommates.”

 CAMPUS SYSTEM (GLOBAL STRUCTURE)

The platform must support 3 campuses only:

Maseno Main Campus
Kisumu Town Campus
Odera Akang’o Campus (Yala)
 RULE:

All data must always include a campus field and be filtered by campus.

 UI / DESIGN REQUIREMENTS
Modern SaaS-style UI
Bright, colorful accents (blue, green, purple highlights)
Clean card-based layout
Mobile-first design
Smooth animations
Rounded buttons and soft shadows
Fast navigation (no clutter)
 1. ROLE-BASED SYSTEM

The system has 3 roles:

 STUDENT

Can:

Browse hostels
Filter by campus
View cost breakdown
Find roommates
Contact via WhatsApp

Cannot:

Create listings
Access admin tools
 LANDLORD

Can:

Create hostel listings
Manage properties
View student interest

Must:

Verify identity (OTP + ID + selfie)
Use live camera for photos

Cannot:

Access admin dashboard
 ADMIN

Full control system:

Approve landlords
Review listings
Handle fraud detection
Manage users

Admin access requires an authenticated account with a server-assigned admin role.
Account credentials must never be included in this README or committed to the repository.
 DASHBOARD ROUTING
Student → /student/dashboard
Landlord → /landlord/dashboard
Admin → /admin/dashboard
🏫 2. CAMPUS FILTER SYSTEM
UI REQUIREMENT:

Add a campus selector dropdown on homepage

Options:

All Maseno Campuses
Maseno Main Campus
Kisumu Town Campus
Odera Akang’o Campus
RULE:

Everything (hostels, roommates, search) must be filtered by selected campus.

 3. HOSTEL LISTINGS SYSTEM
FEATURES:
Verified listings only
Live camera photo capture (NO uploads)
GPS auto-location tagging
Campus assignment (REQUIRED)
Reviews system
Availability status:
🟢 Available
🟡 Reserved
🔴 Booked
LISTING STRUCTURE:

Each hostel must include:

Title
Campus
Location (map)
Rent (monthly or semester)
Deposit (optional, only shown if exists)
Amenities
Live photos
Status badge
Verified landlord badge
 4. COST BREAKDOWN SYSTEM

Each listing must clearly show:

Rent (with billing type)
Deposit (ONLY if exists)
Total move-in cost
LOGIC:

\text{Total Move-In Cost} = \text{Rent} + \text{Deposit (if exists)

RULES:
Do NOT show empty deposit
Always highlight total cost in a colored box
 5. VERIFIED LANDLORD SYSTEM
REQUIRED:
Phone OTP verification
National ID upload
Live selfie verification
In-app listing only
STRICT RULES:
No gallery uploads
All images must be taken inside app
GPS must match campus region
 6. FRAUD DETECTION SYSTEM

Automatically flag:

Duplicate images
Unrealistic rent prices
Multiple listings from new accounts
GPS mismatch with campus
Suspicious posting behavior
ACTIONS:
Warn user
Restrict listing visibility
Send to admin review
Suspend account if needed
 7. ROOMMATE MATCHING SYSTEM (CORE FEATURE)
STEP 1: USER FORM

When user taps “Find Roommate”, they fill:

Gender (optional)
Campus (REQUIRED)
Budget range (REQUIRED for best match)
Cleanliness level (Low / Medium / High)
Lifestyle:
Quiet / Social
Early / Night
Habits:
Smoking (Yes/No)
Drinking (Yes/No)
Study style
Short bio (optional)
STEP 2: MATCHING ENGINE

System calculates compatibility score based on:

Campus match (highest priority)
Budget match
Lifestyle compatibility
Cleanliness match
Habit compatibility
Study style similarity
MATCH SCORE:

Compatibility Score=w
1
	​

(Campus)+w
2
	​

(Budget)+w
3
	​

(Lifestyle)+w
4
	​

(Cleanliness)+w
5
	​

(Habits)+w
6
	​

(Study Style)

STEP 3: RESULTS DISPLAY
🟢 90–100% = Perfect Match
🟡 70–89% = Good Match
🟠 50–69% = Possible Match
🔴 Below 50% = Hidden or low priority
CONTACT:
WhatsApp button only
Pre-filled message
No phone numbers shown
 8. BOOKING SYSTEM

Statuses:

Available
Reserved
Booked
RULES:
Booked = cannot be contacted
Reserved = pending confirmation
Auto-update after actions
💳 9. PAYMENTS (PHASE 2)
Rent payments
Deposit handling
Booking confirmation system
Optional escrow system
 10. USER FLOWS
 STUDENT FLOW:
Select campus
Browse hostels
View cost breakdown
Contact landlord or book
Find roommate
 LANDLORD FLOW:
Register
Verify identity
Create listing (live camera)
Select campus
Submit for approval
 ADMIN FLOW:
Approve landlords
Review listings
Monitor fraud
Manage users
 11. MAIN UI SCREENS
HOME PAGE:
Logo (UNISTAY)
Campus selector (TOP)
Search bar
Featured hostels
Roommate section
HOSTEL PAGE:
Image slider
Cost breakdown box
Map view
Status badge
WhatsApp contact
ROOMMATE PAGE:
Profile cards
Filters
Match score
WhatsApp button
LANDLORD DASHBOARD:
My listings
Create listing
Booking requests
ADMIN DASHBOARD:
Listings approval
Fraud alerts
User management
Map view
 12. DESIGN SYSTEM
FONT:

Manrope

COLORS:
Primary: Blue (#1E40AF)
Success: Green (#22C55E)
Warning: Yellow (#FACC15)
Danger: Red (#EF4444)
Background: White / Light Gray
STYLE:
Modern SaaS UI
Clean cards
Smooth animations
Mobile-first
Bright accents
 13. STRICT RULES

✔ Campus-based filtering mandatory
✔ Live photo capture only
✔ Transparent pricing always shown
✔ WhatsApp-only roommate contact
✔ No hidden listings or data

 FINAL PRODUCT RESULT

UNISTAY becomes:

A modern, colorful, secure Maseno University housing platform with:

Verified hostel listings
Smart roommate matching
Transparent pricing system
Campus-based filtering
Fraud protection system
WhatsApp communication layer

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://unistaymaseno.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/8610acb8-09d3-4726-a6ce-6dfcb22e8889).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

### Security and credentials

- Never commit passwords, personal admin login details, private API keys, service-role keys, database credentials, or private key files.
- Store server-side secrets in Lovable Cloud Project Settings → Secrets; never put private secrets in frontend code or `VITE_` variables.
- The platform-managed frontend configuration contains public connection values only, not administrative credentials.
- Keep local secret files untracked. The platform manages `.gitignore`; configure repository exclusions before adding private files. Ignore rules do not remove files that are already tracked.
- If a credential has been exposed, change or revoke it immediately. Removing it from current files does not remove it from previous Git commits, forks, or downloaded copies.
- Historical migrations are immutable in this project. An old account-specific migration still contains a personal admin email, but no password; removing that identity and cleaning prior Git commits requires separate repository maintenance.

### Local development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
