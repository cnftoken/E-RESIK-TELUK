interface BrandWordmarkProps {
  className?: string;
  nameClassName?: string;
  byClassName?: string;
}

export function BrandWordmark({
  className = '',
  nameClassName = 'text-xl font-bold tracking-tight text-foreground',
  byClassName = 'mt-0.5 text-[0.625rem] font-medium tracking-[0.08em] text-muted-foreground',
}: BrandWordmarkProps) {
  return (
    <span className={`inline-flex flex-col leading-tight ${className}`}>
      <span className={nameClassName}>KPP MULIA SEJATI</span>
      <span className={byClassName}>by E-RESIK-TELUK</span>
    </span>
  );
}
