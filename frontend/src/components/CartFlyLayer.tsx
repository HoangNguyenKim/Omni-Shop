import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useCart } from '../context/CartContext';

export function CartFlyLayer() {
  const { flyTokens, removeFlyToken } = useCart();
  const prefersReducedMotion = useReducedMotion();

  if (prefersReducedMotion) {
    return null;
  }

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[60] overflow-hidden"
    >
      <AnimatePresence>
        {flyTokens.map((token) => {
          const midX = (token.startX + token.endX) / 2;
          const arcPeakY = Math.min(token.startY, token.endY) - 90;

          return (
            <motion.div
              key={token.id}
              initial={{
                x: token.startX - 24,
                y: token.startY - 24,
                scale: 1,
                opacity: 1,
              }}
              animate={{
                x: [token.startX - 24, midX - 20, token.endX - 14],
                y: [token.startY - 24, arcPeakY, token.endY - 14],
                scale: [1, 0.88, 0.35],
                opacity: [1, 0.95, 0.25],
              }}
              exit={{ opacity: 0 }}
              transition={{
                duration: 0.68,
                ease: [0.22, 1, 0.36, 1],
              }}
              onAnimationComplete={() => removeFlyToken(token.id)}
              className="fixed top-0 left-0 w-12 h-12 rounded-full overflow-hidden border-2 border-[#B83B2B] shadow-lg bg-[#FDFBF7]"
            >
              <img
                src={token.imageUrl}
                alt=""
                className="w-full h-full object-cover block"
              />
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
