import { motion } from 'framer-motion';
import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../three/theme.jsx';

export default function ThemeToggle() {
  const { theme, toggle } = useTheme();
  const day = theme === 'day';
  return (
    <button role="switch" aria-checked={day} onClick={toggle} aria-label={day ? 'Switch to night mode' : 'Switch to day mode'} title={day ? 'Switch to night mode' : 'Switch to day mode'}
      className="relative h-8 w-14 shrink-0 overflow-hidden rounded-full ring-1 ring-inset ring-black/10 transition-[background] duration-500 dark:ring-white/20"
      style={{ background: day ? 'linear-gradient(135deg,#7CC0FF,#CFE9FF)' : 'linear-gradient(135deg,#170B33,#2A3F86)' }}>
      <Moon className="absolute left-2 top-2 h-4 w-4 text-sky-200/70" aria-hidden />
      <Sun className="absolute right-2 top-2 h-4 w-4 text-amber-100" aria-hidden />
      <motion.span initial={false} animate={{ x: day ? 24 : 0, rotate: day ? 360 : 0 }} transition={{ type: 'spring', stiffness: 420, damping: 26 }}
        className="absolute left-1 top-1 grid h-6 w-6 place-items-center rounded-full bg-white shadow-md">
        {day ? <Sun className="h-3.5 w-3.5 text-amber-500" /> : <Moon className="h-3.5 w-3.5 text-indigo-600" />}
      </motion.span>
    </button>
  );
}
