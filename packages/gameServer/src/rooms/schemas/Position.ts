import { Schema, type } from "@colyseus/schema";

/**
 * Position Schema
 * Represents a 2D position on the game grid
 */
export class Position extends Schema {
  @type("int16") x: number = 0;
  @type("int16") y: number = 0;

  constructor(x: number = 0, y: number = 0) {
    super();
    this.x = x;
    this.y = y;
  }

  equals(other: Position): boolean {
    return this.x === other.x && this.y === other.y;
  }

  clone(): Position {
    return new Position(this.x, this.y);
  }

  set(x: number, y: number): void {
    this.x = x;
    this.y = y;
  }
}

/**
 * Snake Segment Schema
 * Represents a single segment of a snake
 */
export class SnakeSegment extends Schema {
  @type("int16") x: number = 0;
  @type("int16") y: number = 0;

  constructor(x: number = 0, y: number = 0) {
    super();
    this.x = x;
    this.y = y;
  }
}
