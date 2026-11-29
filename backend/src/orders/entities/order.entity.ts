import {
  Column,
  CreateDateColumn,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
  type Relation,
} from 'typeorm';
import { decimalTransformer } from '../../common/decimal.transformer.js';
import { OrderItem } from './order-item.entity.js';

export type ContactChannel = 'ZALO' | 'FACEBOOK' | 'DIRECT';
export type OrderStatus = 'PENDING' | 'CONFIRMED' | 'COMPLETED' | 'CANCELLED';

@Entity('Orders')
export class Order {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', length: 50, unique: true })
  orderCode: string;

  @Column({ type: 'nvarchar', length: 150 })
  customerName: string;

  @Column({ type: 'varchar', length: 25 })
  customerPhone: string;

  @Column({ type: 'nvarchar', length: 500 })
  shippingAddress: string;

  @Column({ type: 'nvarchar', length: 1000, nullable: true })
  note: string | null;

  @Column({
    type: 'decimal',
    precision: 18,
    scale: 0,
    transformer: decimalTransformer,
  })
  totalAmount: number;

  @Column({ type: 'varchar', length: 20 })
  contactChannel: ContactChannel;

  @Column({ type: 'varchar', length: 20, default: 'PENDING' })
  status: OrderStatus;

  @CreateDateColumn({ type: 'datetime2' })
  createdAt: Date;

  @OneToMany(() => OrderItem, (item) => item.order, { cascade: true })
  items: Relation<OrderItem[]>;
}
