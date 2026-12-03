import styles from './Tabs.module.css';

export interface TabItem<T extends string> {
  id: T;
  label: string;
  /** Número que se muestra junto a la etiqueta. */
  count?: number;
}

interface Props<T extends string> {
  label: string;
  items: TabItem<T>[];
  value: T;
  onChange: (id: T) => void;
  size?: 'md' | 'lg';
}

export function Tabs<T extends string>({ label, items, value, onChange, size = 'md' }: Props<T>) {
  return (
    <div className={`${styles.tabs} ${size === 'lg' ? styles.large : ''}`} role="tablist" aria-label={label}>
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          role="tab"
          aria-selected={value === item.id}
          className={styles.tab}
          onClick={() => onChange(item.id)}
        >
          {item.label}
          {item.count !== undefined && <span className={styles.count}>{item.count}</span>}
        </button>
      ))}
    </div>
  );
}
