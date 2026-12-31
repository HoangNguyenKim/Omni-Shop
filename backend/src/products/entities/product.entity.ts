import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
  type Relation,
} from 'typeorm';
import { Category } from '../../categories/entities/category.entity.js';
import { decimalTransformer } from '../../common/decimal.transformer.js';

@Entity('Products')
export class Product {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'int' })
  categoryId: number;

  @ManyToOne(() => Category, (category) => category.products, {
    onDelete: 'NO ACTION',
  })
  @JoinColumn({ name: 'categoryId' })
  category: Relation<Category>;

  @Column({ type: 'varchar', length: 200 })
  name: string;

  @Column({ type: 'varchar', length: 200, unique: true })
  slug: string;

  @Column({ type: 'varchar', length: 500, nullable: true })
  shortDescription: string | null;

  @Column({ type: 'text' })
  description: string;

  @Column({ type: 'varchar', length: 500, nullable: true })
  ingredients: string | null;

  @Column({ type: 'varchar', length: 1000, nullable: true })
  cookingGuide: string | null;

  @Column({ type: 'varchar', length: 500, nullable: true })
  dippingNote: string | null;

  @Column({ type: 'varchar', length: 500, nullable: true })
  storageNote: string | null;

  @Column({ type: 'varchar', length: 100 })
  weightOrUnit: string;

  @Column({ type: 'varchar', length: 60, nullable: true })
  unitNote: string | null;

  @Column({
    type: 'decimal',
    precision: 18,
    scale: 0,
    transformer: decimalTransformer,
  })
  price: number;

  @Column({ type: 'varchar', length: 500 })
  imageUrl: string;

  @Column({ type: 'varchar', length: 500, nullable: true })
  detailImageUrl: string | null;

  @Column({ type: 'varchar', length: 60, nullable: true })
  badgeText: string | null;

  @Column({ type: 'boolean', default: true })
  isAvailable: boolean;

  @Column({ type: 'boolean', default: false })
  isFeatured: boolean;

  @Column({ type: 'int', default: 0 })
  sortOrder: number;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
