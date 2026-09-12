/**
 * core/SceneGraph.js
 *
 * Hierarchical scene node registry mapping parent-child relations.
 */
class SceneNode {
    constructor(id, parentId = null) {
        this.id = id;
        this.parentId = parentId;
        this.children = [];
    }
}

class SceneGraphClass {
    constructor() {
        this.nodes = new Map();
        this.roots = [];
    }

    add(id, parentId = null) {
        const node = new SceneNode(id, parentId);
        this.nodes.set(id, node);

        if (parentId) {
            const parent = this.nodes.get(parentId);
            if (parent) {
                parent.children.push(node);
            }
        } else {
            this.roots.push(node);
        }
        
        if (window.EventBus) {
            window.EventBus.publish('scenegraph:updated', this.getHierarchy());
        }
    }

    remove(id) {
        const node = this.nodes.get(id);
        if (!node) return;

        if (node.parentId) {
            const parent = this.nodes.get(node.parentId);
            if (parent) {
                parent.children = parent.children.filter(c => c.id !== id);
            }
        } else {
            this.roots = this.roots.filter(r => r.id !== id);
        }

        // Recursively remove children
        const children = [...node.children];
        for (const child of children) {
            this.remove(child.id);
        }

        this.nodes.delete(id);
        
        if (window.EventBus) {
            window.EventBus.publish('scenegraph:updated', this.getHierarchy());
        }
    }

    clear() {
        this.nodes.clear();
        this.roots = [];
        if (window.EventBus) {
            window.EventBus.publish('scenegraph:updated', this.getHierarchy());
        }
    }

    getHierarchy() {
        return this.roots;
    }
}

window.SceneGraph = new SceneGraphClass();
