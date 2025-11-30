import express from "express";
const app = express();
import cors from "cors";
import dotenv from "dotenv";
import { MongoClient, ServerApiVersion, ObjectId } from "mongodb";

dotenv.config();
import Stripe from "stripe";
const stripe = new Stripe(process.env.STRIPE_SECRET);
const port = process.env.PORT || 3000;
import crypto from "crypto";

 function generateTrackingId({ prefix = "PRCL", randomBytes = 4 } = {}) {
  
  const ts = Date.now().toString(36).toUpperCase();

  const rand = crypto.randomBytes(randomBytes).toString("hex").toUpperCase();
 
  return `${prefix}-${ts}-${rand}`;
}

app.use(cors());
app.use(express.json());

const uri = `mongodb+srv://${process.env.DB_USER}:${process.env.DB_PASS}@cluster0.o1q86jz.mongodb.net/?appName=Cluster0`;

const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  },
});
async function run() {
  try {
    await client.connect();
    const db = client.db("zapshift_Db");
    const percelsCollection = db.collection("Percels");
    const userCollection = db.collection("users");
    const paymentCollection = db.collection("payments")

    app.get("/percel/:id", async (req, res) => {
      const id = req.params.id;
      const query = { _id: new ObjectId(id) };
      try {
        const result = await percelsCollection.findOne(query);
        res.send(result);
      } catch (err) {
        res.status(400).json({
          message: "Sever Error!",
        });
      }
    });

    app.get("/percels", async (req, res) => {
      const query = {};
      const { email } = req.query;

      try {
        if (email) {
          query.senderEmail = email;
        }

        const options = { sort: { createAt: -1 } };

        const result = await percelsCollection.find(query, options).toArray();
        res.status(201).json(result);
      } catch (error) {
        res.status(500).json({ message: "server Error" });
      }
    });

    app.post("/register", async (req, res) => {
      const newUser = req.body;

      try {
        const existing = await userCollection.findOne({
          email: req.body.email,
        });
        if (existing) {
          return res.status(400).json({
            message: "Email Exists!",
          });
        }
        const result = await userCollection.insertOne(newUser);
        res.status(201).json({
          message: "User Created Successfully!",
          result,
        });
      } catch (err) {
        res.status(400).json({
          message: "Server Error!",
          err,
        });
      }
    });

    app.post("/percels", async (req, res) => {
      const percel = req.body;
      percel.createAt = new Date();
      const result = await percelsCollection.insertOne(percel);
      res.send(result);
    });

    app.delete("/percel/:id", async (req, res) => {
      const id = req.params.id;
      const query = { _id: new ObjectId(id) };
      try {
        const result = await percelsCollection.deleteOne(query);
        res.status(201).json({
          message: "Deleted SuccessFully!",
          result,
        });
      } catch (err) {
        res.status(400).json({
          message: "Server Error",
        });
      }
    });

    app.post("/payment-checkout-session", async (req, res) => {
      const paymentInfo = req.body;
      const amount = parseInt(paymentInfo.cost)*100;
      const session = await stripe.checkout.sessions.create({
        line_items: [
          {
            
           price_data: {
            currency: "usd",
            unit_amount: amount,
            product_data:{
             name:`Please Pay For ${paymentInfo.percelName}`
            }

            },
            quantity: 1,
          },
        ],
        mode: "payment",
        metadata: {
          percelId:paymentInfo.percelId,
          percelName: paymentInfo.percelName,
        },
        customer_email:paymentInfo.senderEmail,
        success_url: `${process.env.SITE_DOMAIN}/dashboard/payment-success?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${process.env.SITE_DOMAIN}/dashboard/payment-cancelled`,
      });
      res.send({url : session.url})
    });

    app.patch("/session-status", async (req, res) => {
      const sessionId = req.query.session_id;
      const session = await stripe.checkout.sessions.retrieve(sessionId)
       console.log(session)
      if(session.payment_status === 'paid'){
       const id = session.metadata.percelId;
       const query = {_id: new ObjectId(id)}
       const trackingId = generateTrackingId()

       const update = {
        $set: {
          paymentStatus:'paid',
          trackingId: trackingId
        }
       }
       const result = await percelsCollection.updateOne(query, update)
       
       const payment = {
        paymentStatus: session.payment_status,
        transactionId: session.payment_intent,
        percelName: session.metadata.percelName,
        percelId:session.metadata.percelId,
        customerEmail:session.metadata.customer_email,
        amount:session.amount_total/100,
        currency:session.currency,
        paidAt: new Date()

       }
       if(session.payment_status === "paid"){
            const resultPayment = await paymentCollection.insertOne(payment)
            res.send({status: true, 
              modifyParcel: result, 
              transactionId:session.payment_intent,
              trackingId:trackingId,
              paymentInfo: resultPayment})
       }

      }

      return res.send({status: false})
    })

    await client.db("admin").command({ ping: 1 });
    console.log(
      "Pinged your deployment. You successfully connected to MongoDB!"
    );
  } finally {
  }
}
run().catch(console.dir);

app.get("/", (req, res) => {
  res.send("Zapshift Server Running");
});

app.listen(port, () => {
  console.log(`Zapshift Server Running on port ${port}`);
});
