import cron from "node-cron";
import { storage } from "./storage";
import { log } from "./index";

/**
 * Background scheduler for medicine refill alerts.
 * Runs daily at midnight (00:00).
 */
export function setupReminderCron() {
  // "0 0 * * *" - Daily at midnight
  // For testing/visibility, we can log that it's initialized
  log("Initializing reminder refill alert cron job", "cron");

  cron.schedule("0 0 * * *", async () => {
    log("Running daily refill alert check...", "cron");
    try {
      const pendingReminders = await storage.getPendingRefillReminders();
      log(`Checked ${pendingReminders.length} potential reminders for alerts`, "cron");

      for (const reminder of pendingReminders) {
        // In a real app, this would trigger a push notification, email, or SMS.
        // For this MVP, we log the notification and update the database.
        log(`NOTIFICATION: Refill alert for ${reminder.medicineName} (User: ${reminder.userId}). Medicine finishes on ${new Date(reminder.finishDate).toLocaleDateString()}`, "cron");
        
        await storage.markRefillNotified(reminder.id);
        log(`Updated reminder ${reminder.id} as notified`, "cron");
      }

      if (pendingReminders.length === 0) {
        log("No reminders matched today's refill alert criteria", "cron");
      }
    } catch (error) {
      console.error("Error in refill alert cron job:", error);
    }
  });

  // Optional: Immediate check on startup for debugging (uncomment if needed)
  // runCheck();
}

async function runCheck() {
  log("Running manual refill alert check on startup...", "cron");
  try {
    const pendingReminders = await storage.getPendingRefillReminders();
    for (const reminder of pendingReminders) {
      log(`NOTIFICATION: [Startup Check] Refill alert for ${reminder.medicineName}`, "cron");
      await storage.markRefillNotified(reminder.id);
    }
  } catch (error) {
    console.error("Error in startup refill check:", error);
  }
}
