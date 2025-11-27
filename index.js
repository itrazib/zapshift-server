const express = require('express')
const app = express()
require('dotenv').config()
const cors = require("cors")
const { MongoClient, ServerApiVersion } = require('mongodb');
const port = process.env.PORT || 3000

app.use(cors())
app.use(express.json())

// jSfF1FbMwuHr0pR4

const uri = `mongodb+srv://${process.env.DB_USER}:${process.env.DB_PASS}@cluster0.o1q86jz.mongodb.net/?appName=Cluster0`;

const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  }
});
async function run() {
  try {
   
    await client.connect();
    const db = client.db("zapshift_Db")
    const percelsCollection = db.collection("Percels")

    app.get("/percels", async(req, res) => {
        try{
            const result = await percelsCollection.find().toArray();
            res.status(200).json(result)
        } catch(error){
            res.status(500).json({message : "server Error"})
        }
    })

    app.post("/percels", async(req, res) => {
        const percel = req.body;
        const result = await percelsCollection.insertOne(percel)
        res.send(result)
    })
    
   
    await client.db("admin").command({ ping: 1 });
    console.log("Pinged your deployment. You successfully connected to MongoDB!");
  } finally {
    
  }
}
run().catch(console.dir);

app.get('/', (req, res) => {
  res.send('Zapshift Server Running')
})

app.listen(port, () => {
  console.log(`Zapshift Server Running on port ${port}`)
})

