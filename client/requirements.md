## Packages
framer-motion | For fluid animations, transitions, and the Emergency Mode full-screen overlay
date-fns | For formatting dates and reminder finish dates
recharts | For pharmacist analytics dashboard (sales, inventory stats)

## Notes
The application has user roles: USER, PHARMACIST, DELIVERY, ADMIN.
Navigation to respective dashboards is based on the user's intent to operate in that mode.
Geolocation is requested for Emergency Requests.
useAuth hook is pre-existing and imported from @/hooks/use-auth.
