/**
 * Where the subject of each still is, as fractions of its width and height.
 * A phone keeps a quarter of a still's width and an ultrawide window loses a
 * quarter of its height, so the crop centres on this point, not on the middle
 * (.still-art in globals.css). Read by eye from the stills on 2026-12-28.
 * Where two people stand far apart, it is the one a phone should keep.
 */
export const STILL_FOCUS: Record<string, readonly [x: number, y: number]> = {
  "/hoyAALgfmjMEK7O1wZ4r8wT91RP.jpg": [0.48, 0.25], // Drive
  "/ivJ5UzT6IzucLVfbZwCCwiJJoBz.jpg": [0.49, 0.38], // Portrait of a Lady on Fire
  "/neeNHeXjMF5fXoCJRsOmkNGC7q.jpg": [0.51, 0.42], // Oppenheimer
  "/rmiG2uwcNoGFmBKMoa1pIcf514L.jpg": [0.33, 0.58], // The Truman Show
  "/rvtdN5XkWAfGX6xDuPL6yYS2seK.jpg": [0.51, 0.35], // The Batman
  "/8sNiAPPYU14PUepFNeSNGUTiHW.jpg": [0.68, 0.48], // Interstellar, left a little right of centre
  "/8MUZz7oPXQftFTslZpRP3CVMOoq.jpg": [0.45, 0.55], // Arrival
  "/2lBOQK06tltt8SQaswgb8d657Mv.jpg": [0.55, 0.38], // 1917
  "/fRGxZuo7jJUWQsVg9PREb98Aclp.jpg": [0.76, 0.28], // Whiplash
  "/TU9NIjwzjoKPwQHoHshkFcQUCG.jpg": [0.42, 0.38], // Parasite
  "/24Ov8wnusgnzXwjV1eDm0Lzo5da.jpg": [0.53, 0.42], // Dune: Part Two
  "/uqOuJ50EtTj7kkDIXP8LCg7G45D.jpg": [0.46, 0.4], // Ex Machina
  "/bBQHALHRAaaORlPNXv7fNcRXYdx.jpg": [0.5, 0.42], // Get Out
  "/6G6nqSW9S7EHA9HrYl0Z8uo2H7f.jpg": [0.48, 0.55], // Pan's Labyrinth
  "/aCnpRvVBqltC8ZuVP67C4fdUCb4.jpg": [0.46, 0.35], // Nightcrawler
  "/7HR38hMBl23lf38MAN63y4pKsHz.jpg": [0.83, 0.55], // Past Lives
  "/1YnZchmaGc8dchgRPDpR1KGrixA.jpg": [0.55, 0.35], // Her
  "/ffQFnAUm2Uu4RU0nijpjPRf9TBT.jpg": [0.66, 0.3], // In the Mood for Love
  "/jm1oD3eB08LImSwL1LrzF9AJQ5b.jpg": [0.55, 0.4], // Moonlight
  "/gNdLJU9TxrpGx4dkZidjys3fyy0.jpg": [0.46, 0.42], // Blade Runner 2049
  "/6ITVHoipvxAS8luzKtHTbPaHLtT.jpg": [0.82, 0.5], // Lost in Translation
  "/nlPCdZlHtRNcF6C9hzUH4ebmV1w.jpg": [0.5, 0.5], // La La Land
  "/zeoaHdXRDd5IoUiMVsNhwTZm78B.jpg": [0.62, 0.42], // Ratatouille
  "/6n53UI4mX9QMfe2S0Pgt8mGebY1.jpg": [0.61, 0.42], // Amélie
  "/xHDynIimfsgj0ZOs0j5ma8v1vmM.jpg": [0.5, 0.35], // The Grand Budapest Hotel
  "/mMtUybQ6hL24FXo0F3Z4j2KG7kZ.jpg": [0.74, 0.38], // Your Name.
  "/gDcu0DkF7atjWbJtfpw43yZrNoq.jpg": [0.38, 0.35], // Lady Bird
  "/meeileDF37uB8ykIs4iFb713ABO.jpg": [0.68, 0.45], // Sicario
  "/3RFmTz5h2UuFWEV4oH00XICBR9y.jpg": [0.74, 0.38], // Prisoners
  "/fjk4eE8Ypke4YLv5A3ArDH4GzYH.jpg": [0.73, 0.45], // Manchester by the Sea
  "/9UAKA6ceZi6TgQwTAAMt7DWwYPI.jpg": [0.63, 0.4], // There Will Be Blood
  "/cfT29Im5VDvjE0RpyKOSdCKZal7.jpg": [0.44, 0.45], // The Dark Knight
  "/AmR3JG1VQVxU8TfAvljUhfSFUOx.jpg": [0.51, 0.45], // Alien
  "/tSPT36ZKlP2WVHJLM4cQPLSzv3b.jpg": [0.5, 0.4], // The Godfather
  "/suaEOtk1N1sgg2MTM7oZd2cfVp3.jpg": [0.6, 0.28], // Pulp Fiction
  "/c6OLXfKAk5BKeR6broC8pYiCquX.jpg": [0.5, 0.48], // Fight Club
  "/66Kn4XWhkuPkJxOJyPEx4U2CUfN.jpg": [0.69, 0.55], // Forrest Gump
  "/tsRy63Mu5cu8etL1X7ZLyf7UP1M.jpg": [0.74, 0.3], // Breaking Bad
  "/w5IDXtifKntw0ajv2co7jFlTQDM.jpg": [0.5, 0.4], // 2001: A Space Odyssey
};
