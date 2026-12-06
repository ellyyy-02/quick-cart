// ============================================================================
// DBSYS32 Final Project — Milestone 4: NoSQL on MongoDB Atlas
// Group Name : QuickCart
// Scenario   : E-Commerce System
// Members    : Francis Elly U. Damos, Andrew Jomuad, Earl Abella,
//              Brielle Pasaje, John Paul Tayao
// File       : /nosql/QuickCart_M4_Queries.js
// Tag        : m4
//
// Connection Example (SECURITY: password masked — never commit real credentials):
//   mongosh "mongodb+srv://quickcart_user:********@quickcart-cluster.mongodb.net/quickcart_nosql"
//
// Database   : quickcart_nosql
// Collection : product_reviews
//
// Design Summary:
//   * Embedded : images[] array (photo attachments) & adminReply{} sub-document
//   * Referenced: productId (MySQL products.product_id) & userId (MySQL users.user_id)
//   * Flexible : optional fields (images, adminReply, tags, helpfulCount, variantPurchased, editedAt)
// ============================================================================

use("quickcart_nosql");

// Reset collection so script is safely re-runnable
db.product_reviews.drop();

// ----------------------------------------------------------------------------
// 1. INSERT MANY (16 sample review documents with flexible fields & embedding)
// ----------------------------------------------------------------------------
db.product_reviews.insertMany([
  {
    productId: 1,
    userId: 6,
    reviewerName: "John Paul Tayao",
    rating: 5,
    comment: "Super crisp AMOLED screen and battery easily lasts two days. Arrived in Carcar well-packed.",
    verifiedPurchase: true,
    variantPurchased: "128GB - Obsidian Black",
    images: [
      { fileName: "rev_p1_u6_box.jpg", url: "/uploads/reviews/rev_p1_u6_box.jpg", caption: "Sealed box on delivery" },
      { fileName: "rev_p1_u6_screen.jpg", url: "/uploads/reviews/rev_p1_u6_screen.jpg", caption: "Display test" }
    ],
    tags: ["fast-delivery", "great-battery", "authentic"],
    helpfulCount: 12,
    adminReply: {
      adminUserId: 1,
      adminName: "Andrew Jomuad",
      message: "Thank you for your 5-star review, John Paul! Enjoy your new AeroPhone X14.",
      repliedAt: ISODate("2026-11-24T09:15:00Z")
    },
    createdAt: ISODate("2026-11-23T14:20:00Z")
  },
  {
    productId: 1,
    userId: 3,
    reviewerName: "Maria Santos",
    rating: 4,
    comment: "Camera is impressive even at night, though the included case feels a bit thin.",
    verifiedPurchase: true,
    variantPurchased: "128GB - Glacier Blue",
    tags: ["good-camera"],
    helpfulCount: 5,
    createdAt: ISODate("2026-11-25T10:05:00Z")
  },
  {
    productId: 2,
    userId: 8,
    reviewerName: "Angela Lim",
    rating: 5,
    comment: "Boots in seconds and handles VS Code plus MySQL Workbench smoothly. Worth every peso!",
    verifiedPurchase: true,
    images: [
      { fileName: "rev_p2_u8_desk.jpg", url: "/uploads/reviews/rev_p2_u8_desk.jpg", caption: "Workstation setup" }
    ],
    tags: ["fast-performance", "sleek-build"],
    helpfulCount: 18,
    adminReply: {
      adminUserId: 2,
      adminName: "Francis Elly U. Damos",
      message: "Glad the NovaBook Pro 14 powers your dev workflow smoothly, Angela!",
      repliedAt: ISODate("2026-11-29T08:00:00Z"),
      editedAt: ISODate("2026-11-29T08:12:00Z")
    },
    createdAt: ISODate("2026-11-28T16:40:00Z")
  },
  {
    productId: 3,
    userId: 3,
    reviewerName: "Maria Santos",
    rating: 5,
    comment: "Noise cancellation blocks out jeepney traffic on A.S. Fortuna. Super comfortable fit.",
    verifiedPurchase: true,
    images: [
      { fileName: "rev_p3_u3_case.jpg", url: "/uploads/reviews/rev_p3_u3_case.jpg", caption: "Charging case size" }
    ],
    tags: ["great-anc", "fast-delivery"],
    helpfulCount: 9,
    adminReply: {
      adminUserId: 1,
      adminName: "Andrew Jomuad",
      message: "Thanks Maria! We appreciate your continued support.",
      repliedAt: ISODate("2026-11-17T11:30:00Z")
    },
    createdAt: ISODate("2026-11-16T18:10:00Z")
  },
  {
    productId: 3,
    userId: 9,
    reviewerName: "Paolo Tan",
    rating: 2,
    comment: "Left earbud occasionally disconnects when walking outdoors. Might need a firmware update.",
    verifiedPurchase: true,
    tags: ["connectivity-issue"],
    helpfulCount: 4,
    createdAt: ISODate("2026-11-19T13:45:00Z")
  },
  {
    productId: 4,
    userId: 4,
    reviewerName: "Earl Abella",
    rating: 5,
    comment: "Tactile brown switches sound clean out of the box and hot-swap sockets work great.",
    verifiedPurchase: true,
    variantPurchased: "Brown Switch - White/Teal",
    images: [
      { fileName: "rev_p4_u4_rgb.jpg", url: "/uploads/reviews/rev_p4_u4_rgb.jpg", caption: "RGB backlight mode" }
    ],
    tags: ["tactile-switches", "sturdy"],
    helpfulCount: 14,
    createdAt: ISODate("2026-11-20T09:50:00Z")
  },
  {
    productId: 5,
    userId: 4,
    reviewerName: "Earl Abella",
    rating: 4,
    comment: "Lightweight and tracks accurately. Dual Bluetooth mode switches seamlessly between laptop and tablet.",
    verifiedPurchase: true,
    createdAt: ISODate("2026-11-20T10:12:00Z")
  },
  {
    productId: 6,
    userId: 5,
    reviewerName: "Brielle Pasaje",
    rating: 5,
    comment: "Tracks steps and sleep accurately and still had 40% battery after a full week!",
    verifiedPurchase: true,
    variantPurchased: "Midnight Strap",
    tags: ["long-battery", "accurate-sensors"],
    helpfulCount: 6,
    adminReply: {
      adminUserId: 1,
      adminName: "Andrew Jomuad",
      message: "Happy to hear FitTrack Band 8 keeps up with your daily routine, Brielle!",
      repliedAt: ISODate("2026-11-22T14:00:00Z")
    },
    createdAt: ISODate("2026-11-21T20:15:00Z")
  },
  {
    productId: 7,
    userId: 10,
    reviewerName: "Claire Mendoza",
    rating: 3,
    comment: "Very quiet on speed 1 and 2, but battery drains quickly when kept on max speed.",
    verifiedPurchase: true,
    helpfulCount: 3,
    editedAt: ISODate("2026-11-24T12:00:00Z"),
    createdAt: ISODate("2026-11-23T19:30:00Z")
  },
  {
    productId: 8,
    userId: 7,
    reviewerName: "Carlo Reyes",
    rating: 4,
    comment: "Clear microphone for Discord calls and comfortable ear cushions during long gaming sessions.",
    verifiedPurchase: true,
    images: [
      { fileName: "rev_p8_u7_mic.jpg", url: "/uploads/reviews/rev_p8_u7_mic.jpg", caption: "Detachable mic" }
    ],
    tags: ["clear-mic", "comfortable"],
    createdAt: ISODate("2026-11-26T21:00:00Z")
  },
  {
    productId: 9,
    userId: 5,
    reviewerName: "Brielle Pasaje",
    rating: 5,
    comment: "Charges my laptop and phone at the same time without overheating. Compact for travel.",
    verifiedPurchase: true,
    tags: ["fast-charging", "compact"],
    helpfulCount: 11,
    createdAt: ISODate("2026-11-22T07:45:00Z")
  },
  {
    productId: 9,
    userId: 9,
    reviewerName: "Paolo Tan",
    rating: 5,
    comment: "Solid GaN charger, replaced three separate adapters on my extension cord.",
    verifiedPurchase: true,
    createdAt: ISODate("2026-11-30T15:20:00Z")
  },
  {
    productId: 10,
    userId: 9,
    reviewerName: "Paolo Tan",
    rating: 4,
    comment: "A bit heavy in a pocket, but genuinely holds 4 full phone charges during brownouts.",
    verifiedPurchase: true,
    tags: ["high-capacity"],
    helpfulCount: 7,
    createdAt: ISODate("2026-12-01T09:10:00Z")
  },
  {
    productId: 11,
    userId: 10,
    reviewerName: "Claire Mendoza",
    rating: 5,
    comment: "Plug-and-play on Windows 11, autofocus is quick, and the built-in privacy cover is a nice touch.",
    verifiedPurchase: true,
    images: [
      { fileName: "rev_p11_u10_mount.jpg", url: "/uploads/reviews/rev_p11_u10_mount.jpg", caption: "Mounted on monitor" }
    ],
    createdAt: ISODate("2026-12-02T11:25:00Z")
  },
  {
    productId: 13,
    userId: 11,
    reviewerName: "Kevin Villanueva",
    rating: 4,
    comment: "Punchy bass for its size and survived poolside splashes in Iloilo.",
    verifiedPurchase: true,
    tags: ["waterproof", "good-bass"],
    helpfulCount: 2,
    createdAt: ISODate("2026-12-03T17:40:00Z")
  },
  {
    productId: 14,
    userId: 12,
    reviewerName: "Trisha Gomez",
    rating: 1,
    comment: "TEST SPAM ENTRY - buy cheap followers here http://spam.example",
    verifiedPurchase: false,
    flaggedForModeration: true,
    createdAt: ISODate("2026-12-04T02:00:00Z")
  }
]);

// Verify total inserted document count (Expected: 16)
db.product_reviews.countDocuments();


// ----------------------------------------------------------------------------
// 2. FIND QUERIES (Filter, Comparison Operators, Logical Operators)
// ----------------------------------------------------------------------------

// 2A. Simple equality filter: fetch all reviews for Product #1 (AeroPhone X14)
db.product_reviews.find({ productId: 1 });

// 2B. Comparison operator ($gte): find all highly rated reviews (4 stars and above)
db.product_reviews.find(
  { rating: { $gte: 4 } },
  { productId: 1, reviewerName: 1, rating: 1, comment: 1 }
);

// 2C. Comparison operator ($lte): admin moderation queue — low-rated reviews (<= 2 stars)
db.product_reviews.find({ rating: { $lte: 2 } });

// 2D. Logical operator ($and): verified reviews with >= 4 stars AND attached photos
db.product_reviews.find({
  $and: [
    { verifiedPurchase: true },
    { rating: { $gte: 4 } },
    { "images.0": { $exists: true } }
  ]
});

// 2E. Logical operator ($or): reviews needing admin attention (low rating <= 2 OR no admin reply yet for productId 1)
db.product_reviews.find({
  $or: [
    { rating: { $lte: 2 } },
    { $and: [{ productId: 1 }, { adminReply: { $exists: false } }] }
  ]
});


// ----------------------------------------------------------------------------
// 3. SORTING & PAGINATION (sort, limit, skip)
// ----------------------------------------------------------------------------

// 3A. Sort: top reviews by rating descending, then newest first
db.product_reviews.find(
  { verifiedPurchase: true },
  { productId: 1, reviewerName: 1, rating: 1, helpfulCount: 1, createdAt: 1 }
).sort({ rating: -1, createdAt: -1 });

// 3B. Pagination (sort + skip + limit): Page 2 of newest verified reviews (5 per page)
db.product_reviews.find(
  { verifiedPurchase: true },
  { productId: 1, reviewerName: 1, rating: 1, comment: 1, createdAt: 1 }
).sort({ createdAt: -1 }).skip(5).limit(5);


// ----------------------------------------------------------------------------
// 4. UPDATE OPERATIONS (updateOne & updateMany)
// ----------------------------------------------------------------------------

// 4A. updateOne: Admin replies to Paolo Tan's 2-star review on Product #3 (adds embedded adminReply sub-document)
db.product_reviews.updateOne(
  { productId: 3, userId: 9 },
  {
    $set: {
      adminReply: {
        adminUserId: 1,
        adminName: "Andrew Jomuad",
        message: "Sorry for the disconnect issue, Paolo! Please contact support@quickcart.ph for a free warranty replacement.",
        repliedAt: new Date()
      }
    }
  }
);

// Verify updateOne result
db.product_reviews.findOne({ productId: 3, userId: 9 });

// 4B. updateMany: Increment helpfulCount by 1 on all 5-star reviews that include customer photos
db.product_reviews.updateMany(
  { rating: 5, "images.0": { $exists: true } },
  { $inc: { helpfulCount: 1 } }
);

// Verify updateMany result
db.product_reviews.find(
  { rating: 5, "images.0": { $exists: true } },
  { productId: 1, reviewerName: 1, rating: 1, helpfulCount: 1 }
);


// ----------------------------------------------------------------------------
// 5. DELETE OPERATION (deleteOne)
// ----------------------------------------------------------------------------

// Admin removes the unverified spam review flagged for moderation
db.product_reviews.deleteOne({
  verifiedPurchase: false,
  flaggedForModeration: true
});

// Verify final document count (Expected: 15 valid verified reviews remaining)
db.product_reviews.countDocuments();
