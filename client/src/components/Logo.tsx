import { Link } from 'react-router-dom';
import logoUrl from '../assets/logo.png';

interface LogoProps {
  to?: string;
  size?: string;
  onClick?: () => void;
}

export default function Logo({ to = '/', size = 'md', onClick }: LogoProps) {
  return (
    <Link to={to} className={`logo logo-${size}`} aria-label="Indemnity home" onClick={onClick}>
      <img className="logo-mark" src={logoUrl} alt="" width={30} height={30} draggable={false} />
      <span dir="ltr">Indemnity</span>
    </Link>
  );
}
