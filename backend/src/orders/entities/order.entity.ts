import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
  type Relation,
} from 'typeorm';
import { decimalTransformer } from '../../common/decimal.transformer.js';
import { OrderItem } from './order-item.entity.js';

export type ContactChannel = 'ZALO' | 'FACEBOOK' | 'DIRECT';
export type OrderStatusReason = 'PAYMENT_TIMEOUT' | 'ITEM_OUT_OF_STOCK';
export type OrderStatus =
  | 'PENDING_PAYMENT'
  | 'PAID'
  | 'SHIPPED'
  | 'COMPLETED'
  | 'OUT_OF_STOCK'
  | 'CANCELLED_REFUNDED'
  | 'CANCELLED_UNPAID'
  | 'NO_SHOW'
  // Trạng thái cũ giữ tương thích tạm trong quá trình nâng cấp sang Chặng 2
  | 'PENDING'
  | 'CONFIRMED'
  | 'CANCELLED';

@Entity('Orders')
@Index('IDX_Orders_customerPhone', ['customerPhone'])
@Index('IDX_Orders_status', ['status'])
@Index('IDX_Orders_deliveryDate', ['deliveryDate'])
export class Order {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', length: 50, unique: true })
  orderCode: string;

  @Column({ type: 'varchar', length: 150 })
  customerName: string;

  @Column({ type: 'varchar', length: 25 })
  customerPhone: string;

  @Column({ type: 'varchar', length: 60, default: 'Hà Nội' })
  province: string;

  @Column({ type: 'varchar', length: 120, nullable: true })
  district: string | null;

  @Column({ type: 'varchar', length: 120, nullable: true })
  ward: string | null;

  @Column({ type: 'varchar', length: 300, nullable: true })
  addressDetail: string | null;

  @Column({ type: 'varchar', length: 500 })
  shippingAddress: string;

  @Column({ type: 'varchar', length: 10, nullable: true })
  deliveryDate: string | null;

  @Column({ type: 'varchar', length: 1000, nullable: true })
  note: string | null;

  @Column({
    type: 'decimal',
    precision: 18,
    scale: 0,
    default: 0,
    transformer: decimalTransformer,
  })
  subtotal: number;

  @Column({
    type: 'decimal',
    precision: 18,
    scale: 0,
    default: 0,
    transformer: decimalTransformer,
  })
  shippingFee: number;

  @Column({
    type: 'decimal',
    precision: 18,
    scale: 0,
    transformer: decimalTransformer,
  })
  totalAmount: number;

  @Column({ type: 'varchar', length: 20, default: 'DIRECT' })
  contactChannel: ContactChannel;

  @Column({ type: 'varchar', length: 30, default: 'PENDING_PAYMENT' })
  status: OrderStatus;

  @Column({ type: 'varchar', length: 30, nullable: true })
  statusReason: OrderStatusReason | null;

  @Column({ type: 'varchar', length: 64, unique: true, nullable: true })
  paymentCode: string | null;

  @Column({ type: Date, nullable: true })
  paymentExpiresAt: Date | null;

  @Column({ type: 'int', default: 0 })
  qrReloadCount: number;

  @Column({ type: 'varchar', length: 100, unique: true, nullable: true })
  idempotencyKey: string | null;

  @Column({ type: Date, nullable: true })
  paidAt: Date | null;

  @Column({ type: 'varchar', length: 120, nullable: true })
  refundBankName: string | null;

  @Column({ type: 'varchar', length: 60, nullable: true })
  refundBankAccountNumber: string | null;

  @Column({ type: 'varchar', length: 150, nullable: true })
  refundBankAccountName: string | null;

  @Column({ type: Date, nullable: true })
  refundedAt: Date | null;

  @Column({ type: 'varchar', length: 120, nullable: true })
  refundTransactionRef: string | null;

  @Column({ type: 'varchar', length: 500, nullable: true })
  noShowReason: string | null;

  @Column({ type: 'varchar', length: 1000, nullable: true })
  internalNote: string | null;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  @OneToMany(() => OrderItem, (item) => item.order, { cascade: true })
  items: Relation<OrderItem[]>;
}
