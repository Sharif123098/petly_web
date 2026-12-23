type Nullable<T> = T | null | undefined
declare function KtSingleton<T>(): T & (abstract new() => any);
export declare class DayPet {
    constructor(kind: string, size: number, width: number, side: number);
    get kind(): string;
    get size(): number;
    get doing(): string;
    set doing(value: string);
    get bones(): Float32Array;
    get root(): Float32Array;
    get x(): number;
    get isBusy(): boolean;
    move(time: number): void;
    draw(time: number): void;
    destroy(): void;
    live(next: string): void;
}
export declare namespace DayPet {
    /** @deprecated $metadata$ is used for internal purposes, please don't use it in your code, because it can be removed at any moment */
    namespace $metadata$ {
        const constructor: abstract new () => DayPet;
    }
}
export declare function meetingNames(): Array<string>;
export declare class StagePet {
    private constructor();
    get kind(): string;
    get size(): number;
    get bones(): Float32Array;
    get root(): Float32Array;
    get x(): number;
    get y(): number;
    get isBusy(): boolean;
    move(time: number): void;
    draw(time: number): void;
}
export declare namespace StagePet {
    /** @deprecated $metadata$ is used for internal purposes, please don't use it in your code, because it can be removed at any moment */
    namespace $metadata$ {
        const constructor: abstract new () => StagePet;
    }
}
export declare class PetDuo {
    constructor(kind: string, size: number, otherKind: string, otherSize: number, width: number, height: number);
    get left(): StagePet;
    get right(): StagePet;
    get onPlay(): (p0: string) => void;
    set onPlay(value: (p0: string) => void);
    resize(newWidth: number, height: number): void;
    can(name: string): boolean;
    play(name: string): void;
    destroy(): void;
}
export declare namespace PetDuo {
    /** @deprecated $metadata$ is used for internal purposes, please don't use it in your code, because it can be removed at any moment */
    namespace $metadata$ {
        const constructor: abstract new () => PetDuo;
    }
}
export declare function jointNames(): Array<string>;
export declare function sizeOf(kind: string): number;
export declare function natureOf(kind: string): Array<number>;
export declare function dayOf(id: number, kind: string): Array<Array<any>>;
export declare class PetPage {
    constructor();
    add(id: number, kind: string, size: number, friends: Array<number>): RoamingPet;
    setLedges(numbers: Array<number>): void;
    setView(width: number, top: number, floor: number): void;
    notice(): void;
    setBusy(busy: boolean): void;
    lookTo(x: number, y: number): void;
}
export declare namespace PetPage {
    /** @deprecated $metadata$ is used for internal purposes, please don't use it in your code, because it can be removed at any moment */
    namespace $metadata$ {
        const constructor: abstract new () => PetPage;
    }
}
export declare class RoamingPet {
    private constructor();
    get id(): number;
    get kind(): string;
    get size(): number;
    get bones(): Float32Array;
    get root(): Float32Array;
    get x(): number;
    get y(): number;
    get anchor(): string;
    get hidden(): number;
    get isShown(): boolean;
    get isBusy(): boolean;
    get doing(): string;
    start(): void;
    call(): void;
    move(time: number): void;
    draw(time: number): void;
    setWeight(weight: number): void;
    touch(x: number, y: number): void;
    stroke(x: number, y: number): void;
    letGo(): void;
    tap(): void;
    rest(): void;
    pickUp(): void;
    carry(x: number, y: number): void;
    drop(): void;
}
export declare namespace RoamingPet {
    /** @deprecated $metadata$ is used for internal purposes, please don't use it in your code, because it can be removed at any moment */
    namespace $metadata$ {
        const constructor: abstract new () => RoamingPet;
    }
}
export declare class HomePet {
    constructor(kind: string, trust: number);
    get kind(): string;
    get bones(): Float32Array;
    get root(): Float32Array;
    get isBusy(): boolean;
    get doing(): string;
    start(): void;
    pause(): void;
    draw(time: number, turn: number, tilt: number): void;
    setWeight(weight: number): void;
    become(lively: number, brave: number, social: number, curious: number): void;
    touch(x: number, y: number): void;
    stroke(x: number, y: number): void;
    tap(): void;
    rest(): void;
    letGo(): void;
    lookTo(across: number, up: number): void;
}
export declare namespace HomePet {
    /** @deprecated $metadata$ is used for internal purposes, please don't use it in your code, because it can be removed at any moment */
    namespace $metadata$ {
        const constructor: abstract new () => HomePet;
    }
}
export declare function coatNames(): Array<string>;