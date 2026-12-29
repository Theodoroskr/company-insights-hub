import { z } from 'zod';
export const contactSchema = z.object({
  first_name: z.string().trim().min(1, 'First name is required').max(100),
  last_name: z.string().trim().min(1, 'Last name is required').max(100),
  email: z.string().trim().email('Enter a valid email address').max(255),
  company: z.string().trim().max(200),
  subject: z.string().trim().min(1, 'Subject is required').max(200),
  message: z.string().trim().min(1, 'Message is required').max(5000),
  news_consent: z.boolean(),
});
export const emptyContact = { first_name: '', last_name: '', email: '', company: '', subject: '', message: '', news_consent: false };
