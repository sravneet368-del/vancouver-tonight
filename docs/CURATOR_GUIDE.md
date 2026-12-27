# Curating the weekend in 110 minutes

The first decision for a visitor is whether a trip is worth the money. Put the confirmed door price, music and hours ahead of filling every box. A partially confirmed card is useful. An unsourced number can cost someone a wasted trip.

Use Vancouver local time and CAD. Sign in with your curator account and open **Admin**. On a local review build, use **Sign in → I’m 19 or older → Continue as demo admin**. Keep the **Demo data** badge and every SAMPLE label out of launch material.

## Weekly rhythm

| When | Budget | What to finish |
| --- | ---: | --- |
| Thursday evening | 38 min | Check the weekend dates. Prepare both rosters, check the highest-interest events and save Friday’s first pass. A Thursday visitor sees “Friday list publishes Thursday evening”. |
| Friday by 6 pm | 27 min | Recheck changed listings and door terms. Save the Friday edition at 6 pm. Spot-check the public page signed out. Review urgent flags. |
| Saturday afternoon | 28 min | Switch to Saturday. Verify a fresh set of listings and publish the update. Check the first three cards and the late filter. Review urgent flags. |
| Monday | 17 min | Finish report and claim review, record the pilot counts and list next week’s highest-value checks. |
| **Total** | **110 min** | Leave ten minutes of margin under two hours. |

Saving publishes immediately. Prepare a timed release in the editor or a private local sheet and press **Save all** at release time. There is no scheduled publisher. A public change can take about a minute to reach a refreshed device. If the budget runs short, prioritize confirmed changes, abuse reports and the most useful listings. Leave the rest TBC. Avoid treating a queue of unknowns as a quota.

## Source rules

Start from the [venue register](DATA_SOURCES.md) and match the city, address, opening date and time zone. Use public pages manually. Do not copy images, scrape restricted pages or use a private message as the public citation.

| Field | Check first | Decision |
| --- | --- | --- |
| DJ, act, music, opening and close | Venue event page, official public Instagram post, [Resident Advisor](https://ra.co/events/ca/vancouver), [DICE](https://dice.fm/) or [Eventbrite](https://www.eventbrite.ca/) | Verify the exact date and room. Recurring formats and usual hours belong in the venue profile. A start time alone proves only the start. |
| Cover | Dated venue or promoter notice explicitly stating the walk-up charge | Enter a numeric amount in CAD. Enter `0` only for verified unconditional free admission. Ticket tiers, minimum spend, an old report or a sold-out notice never establish tonight’s door price. |
| Guestlist | Venue signup page or a dated listing on [Discotech](https://app.discotech.me/) | Record the condition, cutoff and time zone. Keep the normal cover TBC if only a waiver is published. Do not promise admission. |
| Drinks | Current public venue menu | Enter both ends of each regular beer or cocktail range and add the menu URL. Use equal ends for a single example. Describe size and selection in the menu note. Exclude happy hour, pitchers, bottles of spirits, taxes and tips unless clearly included. |
| Door, age, dress, vibe, rail | Venue FAQ, policy, website and [TransLink](https://www.translink.ca/trip-planner) | Use published attire rules. Avoid stereotypes about people. Describe the room and format. The nearest station is approximate. Check the event’s own ID restrictions. |
| Queue | Current dated public update from the venue or promoter | Record the time observed. Remove the note when it becomes unreliable. No unsupported wait estimates. |

Enter the public HTTPS URL and local **Checked on** date. A night has one evidence link. If a second assertion cannot be supported on that page, leave it TBC. A venue profile can have several sources, one per line. If two credible sources conflict, leave that field blank until resolved. Refresh the verification date only after checking the source.

## Fast edits

1. In **Tonight**, select the intended Friday or Saturday. The date picker also accepts future weekends. **Copy last week** immediately inserts missing roster rows only. The DJ, price, times, terms, reason, verdict, queue, check date and source all reset. Existing rows survive. Every venue already appears even without a saved night.
2. On a desktop, use the pinned venue column and Tab across a row. On a phone, expand a venue. The time format is `HH:mm`. A close from midnight through 11:59 am belongs to the next morning. Leave unknowns blank. Default expiry is 4 am, which never implies a confirmed closing time. A later verified Saturday close remains reachable through the Sunday after-hours link.
3. For a batch, choose **Paste rows → Copy venue template**. Paste the template into a local spreadsheet, keep times and ISO dates as text, and edit one venue per row. Use the columns below in order. Copy **only changed rows** with all columns, tab-separated. An optional header must match exactly. Use `TBC` or a blank for each unknown.
4. **Load drafts** validates the pasted rows. Review the count and field values. Each included row replaces all its prior fields when saved. Empty cells clear facts. Skip unchanged rows. Use **Discard** to abandon the batch. For a local fixture, **Reset sample** starts a blank real draft.
5. **Save all** writes up to 40 venues for one date together. A failed validation saves none. Fix the identified row, then resubmit. Drafts survive switching curator tabs within the page. Save before browser history, a refresh, another tab or a device change.
6. Use **TBC → Night details** or **Venue profiles** to jump to gaps. Use **Venues** to add a venue, edit the permanent profile, change source links or toggle **Featured**. Keep the label visible. It only breaks ties in the default verdict sort.
7. Open **Export** and select a date. CSV covers that night. JSON covers its weekend. These files contain profiles, dated records and public summaries. They can include expired curator entries and local samples. Keep them private, outside Git.

```text
venueId	act	genre	cover	opens	closes	guestlist	verdict	reason	queue	sourceUrl	checkedOn
```

## Verdict and review

Use a 1–5 editorial score with a single reason up to 115 characters. A 5 is a strong recommendation for a defined audience, a 3 calls out a trade-off and a 1 needs a specific, verified drawback. Reserve 2 and 4 for intermediate calls. If you cannot explain a score, clear both fields. Public reports have a separate average.

In **Queue → Reports**, read flagged comments first. **Keep** clears the flag and **Reject** removes the entry from public results. Flagged comments remain visible pending review. For new reports approve relevant, plausible first-hand observations. Reject identifying details, abuse, spam and unsupported accusations. Never turn a reported payment into a current price. If someone edits while you review, refresh and read the latest version before deciding.

In **Claims**, verify any proposed correction with a public source. Make the edit separately, then **Resolve**. **Dismiss** unsupported requests. Neither action grants access. Escalate unresolved privacy or safety issues to the owner within the pilot, without reposting private text.
