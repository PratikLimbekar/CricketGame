export class StorageSystem {
    static SAVE_KEY = 'cricket_career_saves';

    static getSaves() {
        try {
            const data = localStorage.getItem(this.SAVE_KEY);
            if (data) return JSON.parse(data);
        } catch (e) {
            console.error('Failed to parse career saves', e);
        }
        return [null, null, null, null];
    }

    static saveCareer(slotIndex, data) {
        const saves = this.getSaves();
        saves[slotIndex] = data;
        localStorage.setItem(this.SAVE_KEY, JSON.stringify(saves));
    }

    static getCareer(slotIndex) {
        return this.getSaves()[slotIndex];
    }

    static deleteCareer(slotIndex) {
        const saves = this.getSaves();
        saves[slotIndex] = null;
        localStorage.setItem(this.SAVE_KEY, JSON.stringify(saves));
    }
}
