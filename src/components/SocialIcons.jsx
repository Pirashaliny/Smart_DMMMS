// Official brand SVG icons for each social platform

export function FacebookIcon({ size = 24 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <rect width="24" height="24" rx="6" fill="#1877F2"/>
      <path d="M16.5 12H13.5V9.75C13.5 9.336 13.836 9 14.25 9H15.75V6.75H13.5C11.843 6.75 10.5 8.093 10.5 9.75V12H9V14.25H10.5V21H13.5V14.25H15.75L16.5 12Z" fill="white"/>
    </svg>
  )
}

export function InstagramIcon({ size = 24 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <defs>
        <radialGradient id="ig1" cx="30%" cy="107%" r="150%">
          <stop offset="0%" stopColor="#fdf497"/>
          <stop offset="5%" stopColor="#fdf497"/>
          <stop offset="45%" stopColor="#fd5949"/>
          <stop offset="60%" stopColor="#d6249f"/>
          <stop offset="90%" stopColor="#285AEB"/>
        </radialGradient>
      </defs>
      <rect width="24" height="24" rx="6" fill="url(#ig1)"/>
      <rect x="6" y="6" width="12" height="12" rx="4" stroke="white" strokeWidth="1.5" fill="none"/>
      <circle cx="12" cy="12" r="3" stroke="white" strokeWidth="1.5" fill="none"/>
      <circle cx="16.5" cy="7.5" r="1" fill="white"/>
    </svg>
  )
}

export function TikTokIcon({ size = 24 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <rect width="24" height="24" rx="6" fill="#000000"/>
      <path d="M17 8.5C16.1 8.5 15.3 8.1 14.8 7.5V14.5C14.8 16.4 13.2 18 11.3 18C9.4 18 7.8 16.4 7.8 14.5C7.8 12.6 9.4 11 11.3 11C11.5 11 11.7 11 11.9 11.1V13.2C11.7 13.1 11.5 13.1 11.3 13.1C10.5 13.1 9.9 13.7 9.9 14.5C9.9 15.3 10.5 15.9 11.3 15.9C12.1 15.9 12.8 15.3 12.8 14.5V6H14.8C14.9 7.4 15.8 8.4 17 8.5Z" fill="white"/>
      <path d="M17 8.5C16.1 8.5 15.3 8.1 14.8 7.5" stroke="#69C9D0" strokeWidth="0.5"/>
    </svg>
  )
}

export function YouTubeIcon({ size = 24 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <rect width="24" height="24" rx="6" fill="#FF0000"/>
      <path d="M19.8 8.2C19.6 7.5 19 7 18.3 6.8C17 6.5 12 6.5 12 6.5C12 6.5 7 6.5 5.7 6.8C5 7 4.4 7.5 4.2 8.2C4 9.5 4 12 4 12C4 12 4 14.5 4.2 15.8C4.4 16.5 5 17 5.7 17.2C7 17.5 12 17.5 12 17.5C12 17.5 17 17.5 18.3 17.2C19 17 19.6 16.5 19.8 15.8C20 14.5 20 12 20 12C20 12 20 9.5 19.8 8.2Z" fill="white"/>
      <polygon points="10,9.5 14.5,12 10,14.5" fill="#FF0000"/>
    </svg>
  )
}

export function LinkedInIcon({ size = 24 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <rect width="24" height="24" rx="6" fill="#0A66C2"/>
      <path d="M7.5 10H9.5V17H7.5V10Z" fill="white"/>
      <circle cx="8.5" cy="8" r="1.2" fill="white"/>
      <path d="M11 10H13V11C13.4 10.4 14.2 10 15 10C16.7 10 17.5 11 17.5 12.8V17H15.5V13.2C15.5 12.4 15.2 12 14.5 12C13.7 12 13 12.5 13 13.5V17H11V10Z" fill="white"/>
    </svg>
  )
}

export function WhatsAppIcon({ size = 24 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <rect width="24" height="24" rx="6" fill="#25D366"/>
      <path fillRule="evenodd" clipRule="evenodd" d="M12 4.5C7.86 4.5 4.5 7.86 4.5 12C4.5 13.4 4.88 14.72 5.54 15.85L4.5 19.5L8.26 18.48C9.35 19.09 10.63 19.5 12 19.5C16.14 19.5 19.5 16.14 19.5 12C19.5 7.86 16.14 4.5 12 4.5ZM9.5 8.5C9.3 8.5 9 8.6 8.8 8.9C8.6 9.2 8 9.9 8 11.3C8 12.7 8.8 14.1 9 14.3C9.1 14.5 10.9 17.3 13.6 18.4C14.2 18.6 14.7 18.7 15.1 18.6C15.6 18.5 16.5 18 16.7 17.4C16.9 16.8 16.9 16.3 16.8 16.2C16.7 16.1 16.5 16 16.3 15.9C16 15.8 14.6 15.1 14.4 15C14.2 14.9 14 14.9 13.8 15.2C13.6 15.5 13.1 16.1 12.9 16.3C12.8 16.5 12.6 16.5 12.4 16.4C12.1 16.3 11.2 16 10.1 15C9.3 14.3 8.7 13.4 8.6 13.1C8.5 12.9 8.6 12.7 8.7 12.6C8.8 12.5 9 12.3 9.1 12.1C9.2 11.9 9.3 11.8 9.3 11.6C9.4 11.4 9.3 11.2 9.3 11.1C9.2 11 8.8 9.6 8.6 9C8.5 8.6 8.3 8.5 9.5 8.5Z" fill="white"/>
    </svg>
  )
}
