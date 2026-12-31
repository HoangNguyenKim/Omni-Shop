import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  type Relation,
} from 'typeorm';
import { decimalTransformer } from '../../common/decimal.transformer.js';
import { Order } from '../../orders/entities/order.entity.js';
import { PaymentCode } from './payment-code.entity.js';

export type PaymentTransactionStatus = 'MATCHED' | 'UNMATCHED';

@Entity('PaymentTransactions')
@Index('IDX_PaymentTransactions_status_receivedAt', ['status', 'receivedAt'])
export class PaymentTransaction {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'int', nullable: true })
  orderId: number | null;

  @ManyToOne(() => Order, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'orderId' })
  order: Relation<Order | null>;

  @Column({ type: 'int', nullable: true })
  paymentCodeId: number | null;

  @ManyToOne(() => PaymentCode, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'paymentCodeId' })
  paymentCode: Relation<PaymentCode | null>;

  @Column({ type: 'varchar', length: 40, default: 'sepay' })
  gateway: string;

  @Column({ type: 'varchar', length: 120, unique: true })
  gatewayTransactionId: string;

  @Column({
    type: 'decimal',
    precision: 18,
    scale: 0,
    transformer: decimalTransformer,
  })
  amount: number;

  @Column({ type: 'varchar', length: 500, default: '' })
  content: string;

  @Column({ type: 'text' })
  rawPayload: string;

  @Column({ type: 'varchar', length: 20 })
  status: PaymentTransactionStatus;

  @Column({ type: 'varchar', length: 300, nullable: true })
  unmatchedReason: string | null;

  @CreateDateColumn()
  receivedAt: Date;

  @Column({ type: Date, nullable: true })
  handledAt: Date | null;

  @Column({ type: 'varchar', length: 500, nullable: true })
  handledNote: string | null;
}
