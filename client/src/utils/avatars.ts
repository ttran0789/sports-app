// Generate consistent avatar colors based on name
export const getAvatarColor = (name: string): string => {
  const colors = [
    '#EF4444', '#F97316', '#F59E0B', '#EAB308', '#84CC16',
    '#22C55E', '#10B981', '#14B8A6', '#06B6D4', '#0EA5E9',
    '#3B82F6', '#6366F1', '#8B5CF6', '#A855F7', '#D946EF',
    '#EC4899', '#F43F5E'
  ];
  
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  
  return colors[Math.abs(hash) % colors.length];
};

// Generate SVG avatar
export const generateAvatar = (firstName: string, lastName: string): string => {
  const initials = `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase();
  const color = getAvatarColor(`${firstName} ${lastName}`);
  
  return `data:image/svg+xml,${encodeURIComponent(`
    <svg width="80" height="80" viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
      <circle cx="40" cy="40" r="40" fill="${color}"/>
      <text x="40" y="50" text-anchor="middle" fill="white" font-family="Arial, sans-serif" font-size="24" font-weight="bold">${initials}</text>
    </svg>
  `)}`;
};

// Get team logo path
export const getTeamLogo = (teamName: string): string => {
  const logoMap: { [key: string]: string } = {
    'Thunder Bolts': '/images/teams/thunder-bolts.svg',
    'Fire Dragons': '/images/teams/fire-dragons.svg',
    'Storm Eagles': '/images/teams/storm-eagles.svg',
    'Lightning Sharks': '/images/teams/lightning-sharks.svg',
  };
  
  return logoMap[teamName] || '/images/teams/default-team.svg';
};