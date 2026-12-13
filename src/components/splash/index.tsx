import { FuzzyText, TrueFocus } from '../react-bits';

export default function Splash() {
  return (
    <div className="flex h-[80vh] w-full flex-col items-center justify-center gap-8 p-4">
      <TrueFocus
        sentence="در حال بارگیری"
        manualMode={false}
        blurAmount={5}
        borderColor="red"
        animationDuration={0.3}
        pauseBetweenAnimations={0.7}
      />
      <FuzzyText children="منتظر بمانید" fontSize={18} />
    </div>
  );
}
