import { Link } from 'react-router-dom';

interface LogoProps {
  to?: string;
  size?: string;
  onClick?: () => void;
}

export default function Logo({ to = '/', size = 'md', onClick }: LogoProps) {
  return (
    <Link to={to} className={`logo logo-${size}`} aria-label="Indemnity home" onClick={onClick}>
      <span dir="ltr">Indemnity</span>
    </Link>
  );
}
