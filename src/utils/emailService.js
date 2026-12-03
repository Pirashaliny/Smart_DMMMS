import emailjs from '@emailjs/browser'

const SERVICE_ID  = import.meta.env.VITE_EMAILJS_SERVICE_ID
const TEMPLATE_ID = import.meta.env.VITE_EMAILJS_TEMPLATE_ID
const PUBLIC_KEY  = import.meta.env.VITE_EMAILJS_PUBLIC_KEY

/**
 * Send welcome email when a company registers.
 * @param {object} company  - { name, email, industry }
 * @param {string} userName - Registered user's name
 */
export async function sendWelcomeEmail(company, userName) {
  const templateParams = {
    to_name:      userName || 'there',
    to_email:     company.email,
    company_name: company.name,
    industry:     company.industry || 'N/A',
    from_name:    'DMMMS Team',
  }

  await emailjs.send(SERVICE_ID, TEMPLATE_ID, templateParams, PUBLIC_KEY)
}
