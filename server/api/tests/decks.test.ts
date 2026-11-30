import { describe, it, expect } from "vitest";
import app from "../src/app.js";

describe("Deck API validation", () => {
    it("should return 404 when updating a deck that does not exist", async () => {
        const response = await app.inject({
            method: "PUT",
            url: "/api/decks/deck-that-does-not-exist",
            payload: {
                name: "Updated Deck",
                cardIds: ["ember-knight"],
            },
        });

        expect(response.statusCode).toBe(404);
        expect(response.json()).toEqual({
            error: "Deck not found",
        });
    });

    it("should return 404 when deleting a deck that does not exist", async () => {
        const response = await app.inject({
            method: "DELETE",
            url: "/api/decks/deck-that-does-not-exist",
        });

        expect(response.statusCode).toBe(404);
        expect(response.json()).toEqual({
            error: "Deck not found",
        });
    });
    it("should reject creating a deck with an empty name", async () => {
        const response = await app.inject({
            method: "POST",
            url: "/api/decks",
            payload: {
                name: "",
                cardIds: ["ember-knight"],
            },
        });

        expect(response.statusCode).toBe(400);
    });

    it("should reject creating a deck with an invalid card ID", async () => {
        const response = await app.inject({
            method: "POST",
            url: "/api/decks",
            payload: {
                name: "Invalid Deck",
                cardIds: ["fake-card"],
            },
        });

        expect(response.statusCode).toBe(400);
    });

    it("should reject updating a deck with an empty name", async () => {
        const response = await app.inject({
            method: "PUT",
            url: "/api/decks/fake-deck-id",
            payload: {
                name: "",
                cardIds: ["ember-knight"],
            },
        });

        expect(response.statusCode).toBe(400);
    });

    it("should reject updating a deck with an invalid card ID", async () => {
        const response = await app.inject({
            method: "PUT",
            url: "/api/decks/fake-deck-id",
            payload: {
                name: "Invalid Deck",
                cardIds: ["fake-card"],
            },
        });

        expect(response.statusCode).toBe(400);
    });

    it("should complete the deck CRUD lifecycle", async () => {
        
        const createResponse = await app.inject({
            method: "POST",
            url: "/api/decks",
            payload: {
                name: "Automated Test Deck",
                cardIds: ["ember-knight", "drowned-oracle"],
            },
        });

        expect(createResponse.statusCode).toBe(201);

        const createdDeck = createResponse.json();
        const deckId = createdDeck.id;

        expect(createdDeck.name).toBe("Automated Test Deck");
        expect(createdDeck.cards).toHaveLength(2);

        
        const getResponse = await app.inject({
            method: "GET",
            url: `/api/decks/${deckId}`,
        });

        expect(getResponse.statusCode).toBe(200);
        expect(getResponse.json().name).toBe("Automated Test Deck");

        
        const updateResponse = await app.inject({
            method: "PUT",
            url: `/api/decks/${deckId}`,
            payload: {
                name: "Updated Automated Deck",
                cardIds: ["stone-warden"],
            },
        });

        expect(updateResponse.statusCode).toBe(200);
        expect(updateResponse.json().name).toBe("Updated Automated Deck");
        expect(updateResponse.json().cards).toHaveLength(1);

        
        const deleteResponse = await app.inject({
            method: "DELETE",
            url: `/api/decks/${deckId}`,
        });

        expect(deleteResponse.statusCode).toBe(204);

        
        const verifyResponse = await app.inject({
            method: "GET",
            url: `/api/decks/${deckId}`,
        });

        expect(verifyResponse.statusCode).toBe(404);
    });
});