export class Inventory {
    constructor() {
        this.drinks = 0;
        this.gifts = 1;
        this.item = false;
        this.money = 0;
    }

    restock() {
        this.drinks = 3;
    }

    sellDrink() {
        if (this.drinks === 0) return false;
        this.drinks--;
        this.money += 2000;
        return true;
    }

    sellAlternative() {
        this.money += 1500;
    }

    sellSnack() {
        this.money += 1200;
    }

    takeItem() {
        this.item = true;
    }

    returnItem() {
        if (!this.item) return false;
        this.item = false;
        return true;
    }

    giveGift() {
        if (this.gifts === 0) return false;
        this.gifts--;
        return true;
    }
}
